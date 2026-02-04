import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { getTenantQuery, supabase, updateWithTenant } from '../lib/supabaseClient';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import Patients from './Patients';
import Appointments from './Appointments';
import Staff from './Staff';
import Inventory from './Inventory';
import Services from './Services';
import CashClosing from './CashClosing';
import AddPatientModal from './AddPatientModal';
import AddAppointmentModal from './AddAppointmentModal';
import TenantSelector from './TenantSelector';
import SetupWizard from './SetupWizard';
import WelcomeScreen from './WelcomeScreen';
import Support from './Support';
import SMTPConfigForm, { getPendingSmtpConfig, applyPendingSmtpConfig } from './SMTPConfigForm';
import { logger } from '../lib/logger';
import logo from '../assets/logo.png';
import './AdminDashboard.css';

// Lazy loading de componentes pesados para optimizar carga inicial
const Reports = lazy(() => import('./Reports'));
const Prescriptions = lazy(() => import('./Prescriptions'));
const MotherVetManagement = lazy(() => import('./MotherVetManagement'));

// Componente de loading para módulos lazy
const ModuleLoader = () => (
    <div className="module-loader foxy-glass" style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        padding: '3rem',
        minHeight: '400px',
        gap: '1rem'
    }}>
        <i className="fi fi-ts-spinner" style={{ fontSize: '2rem', animation: 'spin 1s linear infinite' }}></i>
        <p style={{ margin: 0, opacity: 0.7 }}>Cargando módulo...</p>
        <style>{`
            @keyframes spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
            }
        `}</style>
    </div>
);

const AdminDashboard = ({ onLogout }) => {
    const { currentTenant, tenantId, loading: tenantLoading, isMotherVet, changeTenant, tenants } = useTenant();
    const { showSuccess, showError } = useToast();
    const [activeTab, setActiveTab] = useState('overview');
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth < 768); // Abierto por defecto en móviles

    // Detectar cambios de tamaño de pantalla
    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            // En desktop, si el sidebar estaba cerrado en móvil, abrirlo
            if (!mobile && !isSidebarCollapsed) {
                setIsSidebarOpen(true);
            }
            // En móvil, mantener el sidebar abierto por defecto
            if (mobile && isSidebarOpen === false && window.innerWidth < 768) {
                setIsSidebarOpen(true);
            }
        };

        window.addEventListener('resize', handleResize);
        handleResize(); // Ejecutar al montar

        return () => window.removeEventListener('resize', handleResize);
    }, [isSidebarCollapsed]);

    // Aplicar configuración de correo pendiente (guardada desde Login > Selección Manual) tras login
    useEffect(() => {
        if (!tenantId || !getPendingSmtpConfig()) return;
        applyPendingSmtpConfig(tenantId).then((applied) => {
            if (applied) {
                try {
                    showSuccess('Configuración de correo aplicada correctamente.');
                } catch (_) {}
            }
        });
    }, [tenantId]);

    const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
    const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
    const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
    const [showPreferencesModal, setShowPreferencesModal] = useState(false);
    const [showSmtpConfigModal, setShowSmtpConfigModal] = useState(false);
    const [showSetupWizard, setShowSetupWizard] = useState(false);
    const [showWelcomeScreen, setShowWelcomeScreen] = useState(false);
    const [checkingSetup, setCheckingSetup] = useState(true);
    
    // Estado del usuario actual (staff que está usando la aplicación)
    const [currentUser, setCurrentUser] = useState({
        name: 'Admin',
        email: 'admin@foxy.com',
        photo: null, // URL de la foto si existe
        isStaff: false, // Indica si es un miembro del staff
        staffId: null // ID del staff si existe
    });
    const [currentStaff, setCurrentStaff] = useState(null);
    const [userCredentials, setUserCredentials] = useState({
        login_email: '',
        current_password: '',
        current_password_visible: '',
        new_password: '',
        confirm_password: ''
    });
    const [showCurrentPassword, setShowCurrentPassword] = useState(true);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    /** Logo de la veterinaria (solo administradores, en Preferencias) */
    const [preferencesTenantLogoUrl, setPreferencesTenantLogoUrl] = useState('');
    /** Ref para leer el logo al guardar (evita estado desactualizado por cierre de React) */
    const preferencesTenantLogoRef = useRef('');
    /** Ref para cargar logo solo al abrir el modal (evita pisar el logo recién subido) */
    const preferencesModalOpenedRef = useRef(false);

    // Estados para datos del dashboard
    const [todayAppointments, setTodayAppointments] = useState([]);
    const [weekAppointments, setWeekAppointments] = useState([]);
    const [dashboardStats, setDashboardStats] = useState({
        todayAppointmentsCount: 0,
        newPatientsCount: 0,
        monthlyRevenue: 0,
        activeStaffCount: 0
    });
    const [loadingDashboard, setLoadingDashboard] = useState(true);

    // Cargar tema desde localStorage
    useEffect(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            setIsDarkMode(savedTheme === 'dark');
        }
    }, []);

    // Cargar credenciales cuando se abre el modal de preferencias (tenant o staff)
    useEffect(() => {
        if (!showPreferencesModal) return;

        const loadCredentials = async () => {
            // Staff: cargar email y contraseña desde staff
            if (currentUser.isStaff && currentStaff?.id && tenantId) {
                try {
                    const { data: staffData, error } = await getTenantQuery('staff', tenantId)
                        .select('email, password_plain')
                        .eq('id', currentStaff.id)
                        .single();
                    if (!error && staffData) {
                        setUserCredentials({
                            login_email: staffData.email || '',
                            current_password: staffData.password_plain || '',
                            current_password_visible: staffData.password_plain || '',
                            new_password: '',
                            confirm_password: ''
                        });
                    }
                } catch (error) {
                    logger.error('Error cargando credenciales del staff:', error);
                }
                return;
            }

            // Tenant: cargar desde tenant
            if (currentTenant && !isMotherVet) {
                let passwordPlain = currentTenant.password_plain || '';
                if (!passwordPlain && currentTenant.id) {
                    try {
                        const { data: tenantData, error } = await supabase
                            .from('tenants')
                            .select('password_plain')
                            .eq('id', currentTenant.id)
                            .single();
                        if (!error && tenantData) passwordPlain = tenantData.password_plain || '';
                    } catch (error) {
                        logger.error('Error cargando contraseña:', error);
                    }
                }
                setUserCredentials({
                    login_email: currentTenant.login_email || '',
                    current_password: passwordPlain,
                    current_password_visible: passwordPlain,
                    new_password: '',
                    confirm_password: ''
                });
            }
        };

        loadCredentials();
        // Cargar logo de la veterinaria solo al abrir el modal (no sobrescribir si el usuario ya subió una imagen)
        if (!currentUser.isStaff && currentTenant) {
            if (!preferencesModalOpenedRef.current) {
                preferencesModalOpenedRef.current = true;
                const url = currentTenant.logo_url || '';
                setPreferencesTenantLogoUrl(url);
                preferencesTenantLogoRef.current = url;
            }
        }
    }, [showPreferencesModal, currentTenant, isMotherVet, currentUser.isStaff, currentStaff?.id, tenantId]);

    // Al cerrar el modal de preferencias, marcar para volver a cargar logo la próxima vez que se abra
    useEffect(() => {
        if (!showPreferencesModal) preferencesModalOpenedRef.current = false;
    }, [showPreferencesModal]);

    // Mantener el ref del logo sincronizado con el estado (para que el submit siempre tenga el valor actual)
    useEffect(() => {
        preferencesTenantLogoRef.current = preferencesTenantLogoUrl;
    }, [preferencesTenantLogoUrl]);

    const profileDropdownRef = useRef(null);

    // Cargar staff actual o usuario desde localStorage/base de datos
    useEffect(() => {
        const loadCurrentStaff = async () => {
            if (!tenantId || isMotherVet) {
                // Para MotherVet, usar el usuario guardado o Admin
                const savedName = localStorage.getItem('user_name');
                const savedEmail = localStorage.getItem('user_email');
                const savedPhoto = localStorage.getItem('user_photo');
                
                setCurrentUser({
                    name: savedName || 'Admin',
                    email: savedEmail || 'admin@foxy.com',
                    photo: savedPhoto || null,
                    isStaff: false,
                    staffId: null
                });
                return;
            }

            // Obtener el ID del staff actual desde localStorage
            const currentStaffId = localStorage.getItem('current_staff_id');
            
            if (currentStaffId) {
                try {
                    // Cargar el staff desde la base de datos
                    const { data: staffData, error } = await getTenantQuery('staff', tenantId)
                        .select('id, name, email, photo_url, role, status')
                        .eq('id', currentStaffId)
                        .eq('status', 'Activo')
                        .single();

                    if (!error && staffData) {
                        setCurrentStaff(staffData);
                        setCurrentUser({
                            name: staffData.name,
                            email: staffData.email || 'staff@veterinaria.com',
                            photo: staffData.photo_url || null,
                            isStaff: true,
                            staffId: staffData.id
                        });
                        return;
                    }
                } catch (error) {
                    logger.error('Error cargando staff:', error);
                }
            }

            // current_staff_id es null: el usuario inició sesión como administrador de la veterinaria (tenant).
            // No auto-seleccionar el primer staff para que Preferencias permita guardar logo y credenciales del tenant.
            // No hay staff configurado, usar Admin (tenant)
            const savedName = localStorage.getItem('user_name');
            const savedEmail = localStorage.getItem('user_email');
            const savedPhoto = localStorage.getItem('user_photo');
            
            setCurrentUser({
                name: savedName || 'admin',
                email: savedEmail || 'admin@foxy.com',
                photo: savedPhoto || null,
                isStaff: false,
                staffId: null
            });
        };

        loadCurrentStaff();
    }, [tenantId, isMotherVet]);

    // Cargar tema desde localStorage al iniciar
    useEffect(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            setIsDarkMode(savedTheme === 'dark');
        }
    }, []);

    // Guardar tema cuando cambia
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    }, [isDarkMode]);

    // Función para hashear contraseña (debe ser la misma que se usa en Login y MotherVetManagement)
    const hashPassword = async (password) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    };

    // Función para determinar el nombre del plan según la configuración del tenant
    const getPlanName = () => {
        if (!currentTenant || isMotherVet) return null;
        
        const pricing = currentTenant.settings?.pricing || {};
        
        // Prioridad: Anual > Semestral > Mensual
        if (pricing.plan_annual) {
            return 'Foxy Gold';
        } else if (pricing.plan_semiannual) {
            return 'Foxy Plus';
        } else if (pricing.plan_monthly) {
            return 'Plan Foxy';
        }
        
        return null; // Sin plan configurado
    };

    // Cerrar dropdown al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
                setIsProfileDropdownOpen(false);
            }
        };

        if (isProfileDropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isProfileDropdownOpen]);

    // Verificar si el tenant necesita setup o está vacío
    useEffect(() => {
        const checkTenantSetup = async () => {
            if (tenantLoading || !currentTenant) {
                setCheckingSetup(true);
                return;
            }

            setCheckingSetup(true);
            try {
                // Verificar si el setup está completo
                const setupCompleted = currentTenant.settings?.setup_completed === true;

                if (!setupCompleted) {
                    // Si no está completo, mostrar wizard
                    setShowSetupWizard(true);
                    setShowWelcomeScreen(false);
                    setCheckingSetup(false);
                    return;
                }

                // Si está completo, verificar si tiene datos
                if (!tenantId) {
                    setCheckingSetup(false);
                    return;
                }

                const [patientsRes, appointmentsRes, staffRes] = await Promise.all([
                    getTenantQuery('patients', tenantId).select('*', { count: 'exact', head: true }),
                    getTenantQuery('appointments', tenantId).select('*', { count: 'exact', head: true }),
                    getTenantQuery('staff', tenantId).select('*', { count: 'exact', head: true })
                ]);

                const hasData = (patientsRes.count || 0) > 0 || 
                              (appointmentsRes.count || 0) > 0 || 
                              (staffRes.count || 0) > 0;

                if (!hasData && activeTab === 'overview') {
                    // Si no tiene datos y está en overview, mostrar welcome screen
                    setShowWelcomeScreen(true);
                } else {
                    setShowWelcomeScreen(false);
                }

                setShowSetupWizard(false);
            } catch (error) {
                logger.error('Error verificando setup:', error);
                // En caso de error, permitir continuar
                setShowSetupWizard(false);
                setShowWelcomeScreen(false);
            } finally {
                setCheckingSetup(false);
            }
        };

        checkTenantSetup();
    }, [currentTenant, tenantId, tenantLoading, activeTab]);

    // Función para obtener las citas del día actual
    const fetchTodayAppointments = async () => {
        if (!tenantId) return;
        
        try {
            const today = new Date();
            const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            
            const { data, error } = await getTenantQuery('appointments', tenantId)
                .select('id, pet_name, owner_name, date, time, type, status')
                .eq('date', todayStr)
                .order('time', { ascending: true });
            
            if (error) throw error;
            setTodayAppointments(data || []);
            setDashboardStats(prev => ({ ...prev, todayAppointmentsCount: (data || []).length }));
        } catch (error) {
            logger.error('Error obteniendo citas de hoy:', error);
            setTodayAppointments([]);
        }
    };

    // Función para obtener las citas de la semana actual
    const fetchWeekAppointments = async () => {
        if (!tenantId) return;
        
        try {
            const today = new Date();
            const startOfWeek = new Date(today);
            startOfWeek.setDate(today.getDate() - today.getDay()); // Domingo
            startOfWeek.setHours(0, 0, 0, 0);
            
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6); // Sábado
            endOfWeek.setHours(23, 59, 59, 999);
            
            const startStr = `${startOfWeek.getFullYear()}-${String(startOfWeek.getMonth() + 1).padStart(2, '0')}-${String(startOfWeek.getDate()).padStart(2, '0')}`;
            const endStr = `${endOfWeek.getFullYear()}-${String(endOfWeek.getMonth() + 1).padStart(2, '0')}-${String(endOfWeek.getDate()).padStart(2, '0')}`;
            
            const { data, error } = await getTenantQuery('appointments', tenantId)
                .select('id, pet_name, owner_name, date, time, type, status')
                .gte('date', startStr)
                .lte('date', endStr)
                .order('date', { ascending: true })
                .order('time', { ascending: true });
            
            if (error) throw error;
            setWeekAppointments(data || []);
        } catch (error) {
            logger.error('Error obteniendo citas de la semana:', error);
            setWeekAppointments([]);
        }
    };

    // Función para obtener estadísticas del dashboard
    const fetchDashboardStats = async () => {
        if (!tenantId) return;
        
        try {
            setLoadingDashboard(true);
            
            // Obtener citas de hoy
            await fetchTodayAppointments();
            
            // Obtener citas de la semana
            await fetchWeekAppointments();
            
            // Obtener nuevos pacientes del mes actual (clientes nuevos de la veterinaria)
            const today = new Date();
            const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
            firstDayOfMonth.setHours(0, 0, 0, 0);
            // Formato ISO sin milisegundos para evitar problemas con Supabase
            const firstDayStr = `${firstDayOfMonth.getFullYear()}-${String(firstDayOfMonth.getMonth() + 1).padStart(2, '0')}-${String(firstDayOfMonth.getDate()).padStart(2, '0')}T00:00:00`;
            
            const { data: patientsData, error: patientsError } = await getTenantQuery('patients', tenantId)
                .select('id, name, created_at')
                .gte('created_at', firstDayStr)
                .order('created_at', { ascending: false });
            
            if (!patientsError && patientsData) {
                setDashboardStats(prev => ({ ...prev, newPatientsCount: patientsData.length }));
            } else if (patientsError) {
                logger.error('Error obteniendo nuevos pacientes:', patientsError);
            }
            
            // Obtener personal activo
            try {
                const { data: staffData, error: staffError } = await getTenantQuery('staff', tenantId)
                    .select('id');
                
                if (!staffError && staffData) {
                    // Si la columna 'active' existe, filtrar por ella, sino contar todos
                    const activeStaff = staffData.filter(s => s.active !== false);
                    setDashboardStats(prev => ({ ...prev, activeStaffCount: activeStaff.length }));
                }
            } catch (staffErr) {
                logger.error('Error obteniendo personal activo:', staffErr);
                // Si falla, intentar sin filtro de active
                try {
                    const { data: allStaff } = await getTenantQuery('staff', tenantId)
                        .select('id');
                    if (allStaff) {
                        setDashboardStats(prev => ({ ...prev, activeStaffCount: allStaff.length }));
                    }
                } catch (fallbackErr) {
                    logger.error('Error en consulta de respaldo de staff:', fallbackErr);
                }
            }
            
            // Obtener ingresos mensuales (desde invoices/facturas)
            try {
                const { data: invoicesData, error: invoicesError } = await getTenantQuery('invoices', tenantId)
                    .select('total')
                    .gte('created_at', firstDayStr);
                
                if (!invoicesError && invoicesData) {
                    const monthlyRevenue = invoicesData.reduce((sum, inv) => sum + (parseFloat(inv.total) || 0), 0);
                    setDashboardStats(prev => ({ ...prev, monthlyRevenue }));
                } else if (invoicesError) {
                    logger.error('Error obteniendo ingresos mensuales:', invoicesError);
                    // Si falla, dejar el revenue en 0
                    setDashboardStats(prev => ({ ...prev, monthlyRevenue: 0 }));
                }
            } catch (invoicesErr) {
                logger.error('Error en consulta de facturas:', invoicesErr);
                // Si falla, dejar el revenue en 0
                setDashboardStats(prev => ({ ...prev, monthlyRevenue: 0 }));
            }
            
        } catch (error) {
            logger.error('Error obteniendo estadísticas del dashboard:', error);
        } finally {
            setLoadingDashboard(false);
        }
    };

    // Cargar datos del dashboard cuando cambia el tenant o se muestra el overview
    useEffect(() => {
        if (tenantId && activeTab === 'overview') {
            fetchDashboardStats();
        }
    }, [tenantId, activeTab]);

    const handleSetupComplete = () => {
        setShowSetupWizard(false);
        setShowWelcomeScreen(true);
    };

    const handleWelcomeAction = (tab) => {
        setShowWelcomeScreen(false);
        setActiveTab(tab);
        if (tab === 'patients') {
            setIsPatientModalOpen(true);
        } else if (tab === 'appointments') {
            setIsAppointmentModalOpen(true);
        }
    };

    const handleTabChange = (tab) => {
        setActiveTab(tab);
        // Cerrar sidebar en móviles al cambiar de tab
        if (isMobile) {
            setIsSidebarOpen(false);
        }
    };

    // The toggleTheme function is no longer needed as setIsDarkMode is used directly
    // const toggleTheme = () => {
    //     setTheme(theme === 'light' ? 'dark' : 'light');
    // };

    // Calcular estadísticas dinámicas
    const stats = [
        { 
            label: 'Citas Hoy', 
            value: loadingDashboard ? '...' : String(dashboardStats.todayAppointmentsCount), 
            icon: 'fi-ts-calendar-clock', 
            trend: '' 
        },
        { 
            label: 'Nuevos Pacientes', 
            value: loadingDashboard ? '...' : String(dashboardStats.newPatientsCount), 
            icon: 'fi-ts-circle-user', 
            trend: '' 
        },
        { 
            label: 'Ingresos Mensuales', 
            value: loadingDashboard ? '...' : dashboardStats.monthlyRevenue >= 1000 ? `$${(dashboardStats.monthlyRevenue / 1000).toFixed(1)}k` : `$${dashboardStats.monthlyRevenue.toFixed(2)}`, 
            icon: 'fi-ts-usd-square', 
            trend: '' 
        },
        { 
            label: 'Personal Activo', 
            value: loadingDashboard ? '...' : String(dashboardStats.activeStaffCount), 
            icon: 'fi-ts-user-md', 
            trend: '' 
        },
    ];

    // Formatear hora para mostrar
    const formatTime = (timeStr) => {
        if (!timeStr) return '';
        const [hours, minutes] = timeStr.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour % 12 || 12;
        return `${displayHour}:${minutes} ${ampm}`;
    };

    // Formatear fecha para mostrar (DD/MM/YYYY)
    const formatDate = (dateStr) => formatDateDDMMYYYY(dateStr);

    const renderContent = () => {
        switch (activeTab) {
            case 'patients':
                return <Patients />;
            case 'appointments':
                return <Appointments />;
            case 'staff':
                return <Staff />;
            case 'inventory':
                return <Inventory />;
            case 'services':
                return <Services />;
            case 'cash_closing':
                return <CashClosing />;
            case 'reports':
                return (
                    <Suspense fallback={<ModuleLoader />}>
                        <Reports />
                    </Suspense>
                );
            case 'prescriptions':
                return (
                    <Suspense fallback={<ModuleLoader />}>
                        <Prescriptions />
                    </Suspense>
                );
            case 'mothervet':
                return (
                    <Suspense fallback={<ModuleLoader />}>
                        <MotherVetManagement />
                    </Suspense>
                );
            case 'support':
                return <Support />;
            case 'overview':
            default:
                return (
                    <>
                        <section className="stats-grid">
                            {stats.map((stat, index) => {
                                const isClickable = stat.label === 'Nuevos Pacientes';
                                const CardWrapper = isClickable ? 'div' : 'div';
                                const cardProps = isClickable ? {
                                    onClick: () => handleTabChange('patients'),
                                    style: { cursor: 'pointer' },
                                    title: 'Haz clic para ver Pacientes y Dueños'
                                } : {};
                                
                                return (
                                    <CardWrapper 
                                        key={index} 
                                        className={`stat-card foxy-glass ${isClickable ? 'clickable-stat-card' : ''}`}
                                        {...cardProps}
                                    >
                                        <div className="stat-icon"><i className={`fi ${stat.icon}`}></i></div>
                                        <div className="stat-info">
                                            <h3>{stat.label}</h3>
                                            <p className="stat-value">{stat.value}</p>
                                            <span className="stat-trend">{stat.trend} esta semana</span>
                                        </div>
                                        {isClickable && (
                                            <div className="stat-link-indicator">
                                                <i className="fi fi-ts-arrow-right"></i>
                                            </div>
                                        )}
                                    </CardWrapper>
                                );
                            })}
                        </section>

                        <section className="main-grid">
                            <div className="recent-activity foxy-glass">
                                <h3><i className="fi fi-ts-calendar-star"></i> Próximas Citas</h3>
                                <div className="activity-list">
                                    {loadingDashboard ? (
                                        <div style={{ padding: '2rem', textAlign: 'center', opacity: 0.7 }}>
                                            <i className="fi fi-ts-spinner" style={{ animation: 'spin 1s linear infinite' }}></i>
                                            <p style={{ marginTop: '1rem' }}>Cargando citas...</p>
                                        </div>
                                    ) : weekAppointments.length === 0 ? (
                                        <div style={{ padding: '2rem', textAlign: 'center', opacity: 0.7 }}>
                                            <p>No hay citas programadas para esta semana</p>
                                        </div>
                                    ) : (
                                        weekAppointments.slice(0, 10).map((apt) => {
                                            const isToday = apt.date === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
                                            return (
                                                <div key={apt.id} className="activity-item">
                                                    <span className="time">{formatTime(apt.time)}</span>
                                                    <span className="pet">{apt.pet_name || 'Sin nombre'} {apt.owner_name ? `(${apt.owner_name})` : ''}</span>
                                                    <span className="type">{apt.type || 'Consulta'}</span>
                                                    {!isToday && <span className="date-badge" style={{ fontSize: '0.75rem', opacity: 0.8 }}>{formatDate(apt.date)}</span>}
                                                    <span className={`status-badge ${apt.status === 'Pendiente' ? 'pending' : apt.status === 'Cancelado' ? 'cancelled' : ''}`}>
                                                        {apt.status || 'Pendiente'}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="quick-actions foxy-glass">
                                <h3><i className="fi fi-ts-bolt"></i> Acciones Rápidas</h3>
                                <div className="actions-grid">
                                    <button className="action-btn" onClick={() => setIsPatientModalOpen(true)}><i className="fi fi-ts-square-plus"></i> Nuevo Paciente</button>
                                    <button className="action-btn" onClick={() => setIsAppointmentModalOpen(true)}><i className="fi fi-ts-calendar-plus"></i> Agendar Cita</button>
                                    <button className="action-btn" onClick={() => setActiveTab('inventory')}><i className="fi fi-ts-box-open-full"></i> Ver Inventario</button>
                                    <button className="action-btn" onClick={() => setActiveTab('staff')}><i className="fi fi-ts-user-md"></i> Staff Clínico</button>
                                </div>
                            </div>
                        </section>
                    </>
                );
        }
    };

    return (
        <div className={`admin-container ${isSidebarCollapsed ? 'sidebar-collapsed' : ''} ${isMobile ? 'mobile' : ''} ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`} data-theme={isDarkMode ? 'dark' : 'light'}>
            {/* Overlay para móviles cuando el sidebar está abierto */}
            {isMobile && isSidebarOpen && (
                <div 
                    className="sidebar-overlay"
                    onClick={() => setIsSidebarOpen(false)}
                ></div>
            )}

            {/* Botón para abrir sidebar en móviles */}
            {isMobile && !isSidebarOpen && (
                <button
                    className="mobile-sidebar-toggle"
                    onClick={() => setIsSidebarOpen(true)}
                    title="Abrir menú"
                >
                    <svg 
                        xmlns="http://www.w3.org/2000/svg" 
                        viewBox="0 0 24 24" 
                        width="24" 
                        height="24"
                        fill="currentColor"
                        className="menu-toggle-icon"
                    >
                        <path d="m11.733,23.888l-.707-.707,10.827-10.827c.094-.095.146-.22.146-.354s-.052-.259-.146-.354L11.026.819l.707-.707,10.827,10.827c.283.283.439.66.439,1.061s-.156.777-.439,1.061l-10.827,10.827Zm2.037-11.417c.126-.126.195-.293.195-.471s-.069-.345-.195-.471L2.354.112l-.707.707,11.181,11.181L1.646,23.181l.707.707,11.417-11.417Z"/>
                    </svg>
                </button>
            )}

            <aside className={`sidebar foxy-glass ${isMobile && !isSidebarOpen ? 'hidden' : ''}`}>
                <button
                    className={`sidebar-toggle-btn ${(isMobile && isSidebarOpen) || (!isMobile && !isSidebarCollapsed) ? 'menu-open' : ''}`}
                    onClick={() => {
                        if (isMobile) {
                            setIsSidebarOpen(!isSidebarOpen);
                        } else {
                            setIsSidebarCollapsed(!isSidebarCollapsed);
                        }
                    }}
                    title={isMobile ? (isSidebarOpen ? "Cerrar" : "Abrir") : (isSidebarCollapsed ? "Expandir" : "Contraer")}
                >
                    <svg 
                        xmlns="http://www.w3.org/2000/svg" 
                        viewBox="0 0 24 24" 
                        width="24" 
                        height="24"
                        fill="currentColor"
                        className="menu-toggle-icon"
                    >
                        <path d="m11.733,23.888l-.707-.707,10.827-10.827c.094-.095.146-.22.146-.354s-.052-.259-.146-.354L11.026.819l.707-.707,10.827,10.827c.283.283.439.66.439,1.061s-.156.777-.439,1.061l-10.827,10.827Zm2.037-11.417c.126-.126.195-.293.195-.471s-.069-.345-.195-.471L2.354.112l-.707.707,11.181,11.181L1.646,23.181l.707.707,11.417-11.417Z"/>
                    </svg>
                </button>
                <div className="sidebar-header">
                    <img src="/logo.png" alt="Foxy Logo" className="logo-img" loading="lazy" />
                </div>
                <nav className="sidebar-nav">
                    {isMotherVet ? (
                        <>
                            <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => handleTabChange('overview')}>
                                <span className="nav-icon"><i className="fi fi-ts-house-chimney"></i></span> {!isSidebarCollapsed && "Dashboard"}
                            </button>
                            <button className={activeTab === 'mothervet' ? 'active' : ''} onClick={() => handleTabChange('mothervet')}>
                                <span className="nav-icon">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M12,0C5.383,0,0,5.383,0,12s5.383,12,12,12,12-5.383,12-12S18.617,0,12,0Zm0,1c4.48,0,8.343,2.692,10.056,6.544-.438-.35-.984-.544-1.557-.544h-4.185c-1.032,0-2.01,.345-2.823,1h-2.977c-.798-.648-1.786-1-2.829-1H3.501c-.573,0-1.119,.194-1.557,.544C3.657,3.693,7.52,1,12,1Zm4.314,7h4.185c.451,0,.874,.2,1.16,.549,.286,.349,.399,.803,.312,1.245l-.239,1.196c-.233,1.165-1.265,2.01-2.452,2.01h-2.279c-1.149,0-2.146-.779-2.425-1.894l-.562-2.244c.638-.558,1.445-.862,2.301-.862Zm-6.329,.864l-.561,2.242c-.278,1.115-1.275,1.894-2.425,1.894h-2.279c-1.188,0-2.219-.845-2.452-2.01l-.239-1.196c-.088-.442,.025-.896,.312-1.245,.286-.349,.709-.549,1.16-.549H7.686c.847,0,1.646,.298,2.3,.864Zm2.015,14.136c-6.065,0-11-4.935-11-11,0-.558,.042-1.106,.122-1.641l.166,.828c.327,1.63,1.771,2.813,3.433,2.813h2.279c1.608,0,3.005-1.09,3.396-2.651l.587-2.349h2.035l.587,2.349c.391,1.561,1.787,2.651,3.396,2.651h2.279c1.662,0,3.105-1.183,3.433-2.813l.166-.828c.08,.536,.122,1.084,.122,1.641,0,6.065-4.935,11-11,11Zm5.373-6.833c.184,.206,.166,.521-.04,.706-.097,.086-2.414,2.127-5.333,2.127s-5.236-2.041-5.333-2.127c-.206-.184-.224-.5-.04-.706,.183-.207,.498-.225,.706-.041,.021,.019,2.137,1.873,4.667,1.873s4.646-1.854,4.667-1.873c.207-.185,.522-.166,.706,.041Z"/>
                                    </svg>
                                </span> {!isSidebarCollapsed && "Gestión de Veterinarias"}
                            </button>
                            <button className={activeTab === 'appointments' ? 'active' : ''} onClick={() => handleTabChange('appointments')}>
                                <span className="nav-icon"><i className="fi fi-ts-calendar-clock"></i></span> {!isSidebarCollapsed && "Agenda de Citas"}
                            </button>
                            <button className={activeTab === 'prescriptions' ? 'active' : ''} onClick={() => handleTabChange('prescriptions')}>
                                <span className="nav-icon"><i className="fi fi-ts-file-invoice-dollar"></i></span> {!isSidebarCollapsed && "Facturación"}
                            </button>
                            <button className={activeTab === 'patients' ? 'active' : ''} onClick={() => handleTabChange('patients')}>
                                <span className="nav-icon"><i className="fi fi-ts-users-medical"></i></span> {!isSidebarCollapsed && "Pacientes y Dueños"}
                            </button>
                            <button className={activeTab === 'staff' ? 'active' : ''} onClick={() => handleTabChange('staff')}>
                                <span className="nav-icon"><i className="fi fi-ts-user-md"></i></span> {!isSidebarCollapsed && "Staff Clínico"}
                            </button>
                            <button className={activeTab === 'inventory' ? 'active' : ''} onClick={() => handleTabChange('inventory')}>
                                <span className="nav-icon"><i className="fi fi-ts-boxes"></i></span> {!isSidebarCollapsed && "Inventario / Farmacia"}
                            </button>
                            <button className={activeTab === 'services' ? 'active' : ''} onClick={() => handleTabChange('services')}>
                                <span className="nav-icon"><i className="fi fi-ts-clipboard-list"></i></span> {!isSidebarCollapsed && "Servicios"}
                            </button>
                            <button className={activeTab === 'reports' ? 'active' : ''} onClick={() => handleTabChange('reports')}>
                                <span className="nav-icon"><i className="fi fi-ts-file-invoice-dollar"></i></span> {!isSidebarCollapsed && "Inteligencia de Negocio"}
                            </button>
                            <button className={activeTab === 'cash_closing' ? 'active' : ''} onClick={() => handleTabChange('cash_closing')}>
                                <span className="nav-icon"><i className="fi fi-ts-cash-register"></i></span> {!isSidebarCollapsed && "Cierre de Caja"}
                            </button>
                        </>
                    ) : (
                        <>
                            <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => handleTabChange('overview')}>
                                <span className="nav-icon"><i className="fi fi-ts-house-chimney"></i></span> {!isSidebarCollapsed && "Dashboard"}
                            </button>
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.appointments !== false) && (
                                <button className={activeTab === 'appointments' ? 'active' : ''} onClick={() => handleTabChange('appointments')}>
                                    <span className="nav-icon"><i className="fi fi-ts-calendar-clock"></i></span> {!isSidebarCollapsed && "Agenda de Citas"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.billing !== false) && (
                                <button className={activeTab === 'prescriptions' ? 'active' : ''} onClick={() => handleTabChange('prescriptions')}>
                                    <span className="nav-icon"><i className="fi fi-ts-file-invoice-dollar"></i></span> {!isSidebarCollapsed && "Facturación"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.patients !== false) && (
                                <button className={activeTab === 'patients' ? 'active' : ''} onClick={() => handleTabChange('patients')}>
                                    <span className="nav-icon"><i className="fi fi-ts-users-medical"></i></span> {!isSidebarCollapsed && "Pacientes y Dueños"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.staff !== false) && (
                                <button className={activeTab === 'staff' ? 'active' : ''} onClick={() => handleTabChange('staff')}>
                                    <span className="nav-icon"><i className="fi fi-ts-user-md"></i></span> {!isSidebarCollapsed && "Staff Clínico"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.inventory !== false) && (
                                <button className={activeTab === 'inventory' ? 'active' : ''} onClick={() => handleTabChange('inventory')}>
                                    <span className="nav-icon"><i className="fi fi-ts-boxes"></i></span> {!isSidebarCollapsed && "Inventario / Farmacia"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.services !== false) && (
                                <button className={activeTab === 'services' ? 'active' : ''} onClick={() => handleTabChange('services')}>
                                    <span className="nav-icon"><i className="fi fi-ts-clipboard-list"></i></span> {!isSidebarCollapsed && "Servicios"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.reports !== false) && (
                                <button className={activeTab === 'reports' ? 'active' : ''} onClick={() => handleTabChange('reports')}>
                                    <span className="nav-icon"><i className="fi fi-ts-file-invoice-dollar"></i></span> {!isSidebarCollapsed && "Inteligencia de Negocio"}
                                </button>
                            )}
                            {(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.cash_closing !== false) && (
                                <button className={activeTab === 'cash_closing' ? 'active' : ''} onClick={() => handleTabChange('cash_closing')}>
                                    <span className="nav-icon"><i className="fi fi-ts-cash-register"></i></span> {!isSidebarCollapsed && "Cierre de Caja"}
                                </button>
                            )}
                        </>
                    )}
                </nav>
                <div className="sidebar-footer">
                    {/* Los botones de modo oscuro y logout ahora están en el dropdown del perfil */}
                </div>
            </aside>

            <main className="admin-content">
                <header className="content-header">
                    <h1>
                        {activeTab === 'patients' && 'Pacientes'}
                        {activeTab === 'appointments' && 'Agenda de Citas'}
                        {activeTab === 'staff' && 'Personal y Staff Clínico'}
                        {activeTab === 'inventory' && 'Inventario y Farmacia'}
                        {activeTab === 'services' && 'Servicios Veterinarios'}
                        {activeTab === 'reports' && 'Inteligencia de Negocio'}
                        {activeTab === 'cash_closing' && 'Cierre de Caja'}
                        {activeTab === 'prescriptions' && 'Facturación'}
                        {activeTab === 'mothervet' && 'Gestión de Veterinarias'}
                        {activeTab === 'support' && 'Soporte'}
                        {activeTab === 'overview' && (isMotherVet ? 'Dashboard MotherVet' : 'Resumen de Gerencia')}
                    </h1>
                    <div className="header-actions">
                        {isMotherVet && <TenantSelector />}
                        {isMotherVet && activeTab === 'mothervet' && (
                            <button
                                className="btn-create-tenant-header"
                                onClick={() => {
                                    // Necesitamos acceso a setShowCreateModal desde AdminDashboard
                                    // Por ahora, usaremos un evento personalizado
                                    window.dispatchEvent(new CustomEvent('openCreateTenantModal'));
                                }}
                                title="Agregar Veterinaria"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                    <path d="m21.5,6h-1.5v-3.5c0-1.378-1.121-2.5-2.5-2.5H6.5c-1.379,0-2.5,1.122-2.5,2.5v3.5h-1.5c-1.379,0-2.5,1.122-2.5,2.5v15.5h24v-15.5c0-1.378-1.121-2.5-2.5-2.5ZM1,23v-14.5c0-.827.673-1.5,1.5-1.5h1.5v16H1Zm18,0H5V2.5c0-.827.673-1.5,1.5-1.5h11c.827,0,1.5.673,1.5,1.5v20.5Zm4,0h-3V7h1.5c.827,0,1.5.673,1.5,1.5v14.5Zm-15-9h3v1h-3v-1Zm5,0h3v1h-3v-1Zm-5,4h3v1h-3v-1Zm5,0h3v1h-3v-1Zm-.5-10.5v2.5h-1v-2.5h-2.5v-1h2.5v-2.5h1v2.5h2.5v1h-2.5Z"/>
                                </svg>
                            </button>
                        )}
                        {!isMotherVet && (() => {
                            // Solo mostrar el botón si el usuario actual es el gestor (tiene el mismo login_email que MotherVet)
                            const motherVetTenant = tenants.find(t => t.id === '00000000-0000-0000-0000-000000000001' || t.name === 'MotherVet');
                            
                            // Verificar si el usuario actual es el gestor comparando su login_email con el de MotherVet
                            const isManager = motherVetTenant && 
                                currentTenant?.login_email && 
                                motherVetTenant.login_email && 
                                currentTenant.login_email === motherVetTenant.login_email;
                            
                            if (motherVetTenant && isManager) {
                                return (
                                    <button
                                        className="btn-back-to-mothervet"
                                        onClick={() => changeTenant(motherVetTenant)}
                                        title="Regresar a MotherVet"
                                    >
                                        <i className="fi fi-ts-crown"></i>
                                        <span>Regresar a MotherVet</span>
                                    </button>
                                );
                            }
                            return null;
                        })()}
                        <div className="user-profile header-user-profile" style={{ position: 'relative' }} ref={profileDropdownRef}>
                        <span className="welcome-text">
                            <i className="fi fi-ts-circle-user"></i> 
                            Bienvenid@, <strong>{isMotherVet ? 'King of Pirates' : (currentUser.name || 'admin')}</strong>
                        </span>
                        <div 
                            className="avatar clickable-avatar" 
                            onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                            style={{ cursor: 'pointer' }}
                        >
                            {currentUser.photo ? (
                                <img src={currentUser.photo} alt={currentUser.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                            ) : (
                                currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
                            )}
                        </div>
                        
                        {isProfileDropdownOpen && (
                            <div className="profile-dropdown foxy-glass">
                                <div className="profile-dropdown-header">
                                    <div className="profile-dropdown-avatar">
                                        {currentUser.photo ? (
                                            <img src={currentUser.photo} alt={currentUser.name} />
                                        ) : (
                                            currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
                                        )}
                                    </div>
                                    <div className="profile-dropdown-info">
                                        <div className="profile-dropdown-name">{currentUser.name}</div>
                                        <div className="profile-dropdown-email">
                                            <i className="fi fi-ts-envelope"></i>
                                            {currentUser.email}
                                        </div>
                                    </div>
                                </div>
                                <div className="profile-dropdown-divider"></div>
                                <div className="profile-dropdown-menu">
                                    <button className="profile-dropdown-item" onClick={() => {
                                        setIsProfileDropdownOpen(false);
                                        setShowPreferencesModal(true);
                                    }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                        </svg>
                                        <span>Preferencias</span>
                                    </button>
                                    <button className="profile-dropdown-item" onClick={() => {
                                        setIsDarkMode(!isDarkMode);
                                    }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                            <path d="m11.5 21h1v3h-1zm1-21h-1v3h1zm8.5 11.5v1h3v-1zm-21 1h3v-1h-3zm3.161 7.632.707.707 2.122-2.121-.707-.707zm14.85-14.849.707.707 2.121-2.122-.707-.707zm0 13.435 2.121 2.121.707-.707-2.121-2.121zm-12.021-13.435-2.122-2.122-.707.707 2.122 2.122zm13.01 6.717c0 3.859-3.141 7-7 7s-7-3.141-7-7 3.14-7 7-7 7 3.14 7 7zm-1 0c0-3.309-2.691-6-6-6v12c3.309 0 6-2.691 6-6z"/>
                                        </svg>
                                        <span>{isDarkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
                                    </button>
                                    {!isMotherVet && (
                                        <button className="profile-dropdown-item" onClick={() => {
                                            setActiveTab('support');
                                            setIsProfileDropdownOpen(false);
                                        }}>
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style={{ marginRight: '0.5rem' }}>
                                                <path d="m17,17H7c-2.206,0-4,1.794-4,4v3h1v-3c0-1.654,1.346-3,3-3h.066l2.934,4.401,2-3,2,3,2.935-4.401h.065c1.654,0,3,1.346,3,3v3h1v-3c0-2.206-1.794-4-4-4Zm-8.732,1h3.465l-1.732,2.599-1.732-2.599Zm5.732,2.599l-1.732-2.599h3.465l-1.733,2.599ZM6.677,3.028c1.725-1.538,3.95-2.239,6.27-1.974,3.55.406,6.483,3.264,6.974,6.795.192,1.387.031,2.792-.467,4.063-.488,1.248-1.776,2.087-3.205,2.087h-2.526c.172-.295.278-.634.278-1,0-1.103-.897-2-2-2s-2,.897-2,2,.897,2,2,2h4.248c1.836,0,3.499-1.094,4.137-2.722.56-1.432.741-3.01.525-4.565C20.358,3.736,17.057.519,13.06.061c-2.569-.289-5.136.517-7.048,2.221-1.914,1.708-3.011,4.156-3.011,6.719h1c0-2.277.976-4.454,2.677-5.972Zm4.323,9.972c0-.552.449-1,1-1s1,.448,1,1-.449,1-1,1-1-.448-1-1Zm-4-4c0,1.177.426,2.247,1.11,3.102-.067.29-.11.588-.11.898,0,.173.03.338.051.506-1.254-1.1-2.051-2.71-2.051-4.506,0-3.309,2.691-6,6-6s6,2.691,6,6c0,1.094-.299,2.117-.814,3h-1.227c.639-.839,1.04-1.867,1.04-3,0-2.757-2.243-5-5-5s-5,2.243-5,5Z"/>
                                            </svg>
                                            <span>Soporte</span>
                                        </button>
                                    )}
                                    <div className="profile-dropdown-divider"></div>
                                    <button className="profile-dropdown-item profile-dropdown-logout" onClick={() => {
                                        if (window.confirm('¿Estás seguro de que deseas cerrar sesión?')) {
                                            if (onLogout) {
                                                onLogout();
                                            } else {
                                                // Fallback: limpiar localStorage y recargar
                                                localStorage.removeItem('isLoggedIn');
                                                localStorage.removeItem('currentTenantId');
                                                window.location.reload();
                                            }
                                        }
                                    }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                            <path d="m4 14h8v1h-8c-1.654 0-3 1.346-3 3v6h-1v-6c0-2.206 1.794-4 4-4zm11 7.5v-6c0-.827.673-1.5 1.5-1.5h2.5v-1h-2.5c-1.379 0-2.5 1.122-2.5 2.5v6c0 1.378 1.121 2.5 2.5 2.5h2.5v-1h-2.5c-.827 0-1.5-.673-1.5-1.5zm8.519-3.991-2.688-2.37-.662.75 2.393 2.11h-5.562v1h5.697l-2.528 2.229.662.75 2.684-2.366c.309-.267.485-.651.485-1.054s-.177-.786-.481-1.05zm-9.519-11.509c0 3.309-2.691 6-6 6s-6-2.691-6-6 2.691-6 6-6 6 2.691 6 6zm-1 0c0-2.757-2.243-5-5-5s-5 2.243-5 5 2.243 5 5 5 5-2.243 5-5z"/>
                                        </svg>
                                        <span>Cerrar Sesión</span>
                                    </button>
                                </div>
                            </div>
                        )}
                        </div>
                    </div>
                </header>

                {checkingSetup ? (
                    <div className="loading-container">
                        <i className="fi fi-ts-spinner"></i>
                        <p>Cargando...</p>
                    </div>
                ) : showSetupWizard ? (
                    <SetupWizard onComplete={handleSetupComplete} />
                ) : showWelcomeScreen && activeTab === 'overview' ? (
                    <WelcomeScreen onStart={handleWelcomeAction} />
                ) : (
                    renderContent()
                )}

                <AddPatientModal
                    isOpen={isPatientModalOpen}
                    onClose={() => setIsPatientModalOpen(false)}
                    onSuccess={() => {
                        // Patient saved successfully
                        // Could add a success notification here if needed
                    }}
                />
                <AddAppointmentModal
                    isOpen={isAppointmentModalOpen}
                    onClose={() => setIsAppointmentModalOpen(false)}
                    onSuccess={() => {
                        // Appointment saved successfully
                    }}
                />

                {/* Modal de Preferencias */}
                {showPreferencesModal && (
                    <div className="modal-overlay" onClick={() => setShowPreferencesModal(false)}>
                        <div className="modal-content modal-preferences" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-header">
                                <h2>
                                    <i className="fi fi-ts-gear"></i> Preferencias de Usuario
                                </h2>
                                <button type="button" className="modal-close" onClick={() => setShowPreferencesModal(false)} aria-label="Cerrar">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <line x1="18" y1="6" x2="6" y2="18"></line>
                                        <line x1="6" y1="6" x2="18" y2="18"></line>
                                    </svg>
                                </button>
                            </div>
                            <form 
                                className="modal-form"
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    try {
                                        let skipGenericSuccessAlert = false;
                                        let logoUpdateFailed = false; // si falla por columna, no incluir logo_url en el bloque tenant
                                        // Guardar preferencias de usuario
                                        localStorage.setItem('user_name', currentUser.name);
                                        localStorage.setItem('user_email', currentUser.email);
                                        if (currentUser.photo) {
                                            localStorage.setItem('user_photo', currentUser.photo);
                                        }

                                        // 1) Guardar logo de la veterinaria SIEMPRE que haya tenant y logo seleccionado (no depende de staff/tenant)
                                        if (currentTenant?.id) {
                                            // Usar valor más reciente (state puede tener el último valor si el ref no se actualizó a tiempo)
                                            preferencesTenantLogoRef.current = preferencesTenantLogoUrl || preferencesTenantLogoRef.current;
                                            const logoToSave = String(preferencesTenantLogoRef.current || '').trim();
                                            if (logoToSave.length > 0) {
                                                const { data: tenantAfterLogo, error: logoError } = await supabase
                                                    .from('tenants')
                                                    .update({ logo_url: logoToSave, updated_at: new Date().toISOString() })
                                                    .eq('id', currentTenant.id)
                                                    .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                                                    .single();
                                                if (logoError) {
                                                    logger.error('Error guardando logo en tenant:', logoError);
                                                    logoUpdateFailed = true;
                                                    if (logoError.message?.includes('logo_url') || logoError.message?.includes('column')) {
                                                        skipGenericSuccessAlert = true;
                                                        alert('✅ Preferencias guardadas. El logo no se pudo guardar: falta la columna logo_url. Ejecuta en Supabase (SQL Editor) el archivo supabase_tenants_logo_url.sql y vuelve a subir el logo.');
                                                    } else {
                                                        showError('Error al guardar el logo: ' + (logoError.message || ''));
                                                    }
                                                } else if (tenantAfterLogo && changeTenant) {
                                                    changeTenant(tenantAfterLogo);
                                                }
                                            }
                                        }

                                        // Staff: actualizar perfil y credenciales en tabla staff (nombre, foto, correo, contraseña)
                                        if (currentUser.isStaff && currentStaff?.id && tenantId) {
                                            const updateData = {
                                                name: currentUser.name || currentStaff.name,
                                                photo_url: currentUser.photo || currentStaff.photo_url || null,
                                                email: userCredentials.login_email && userCredentials.login_email.trim() !== ''
                                                    ? userCredentials.login_email.trim()
                                                    : (currentStaff.email || null)
                                            };
                                            if (userCredentials.new_password && userCredentials.new_password.trim() !== '') {
                                                if (userCredentials.new_password !== userCredentials.confirm_password) {
                                                    showError('Las contraseñas no coinciden. Verifica que ambas contraseñas sean iguales.');
                                                    return;
                                                }
                                                if (userCredentials.new_password.length < 8) {
                                                    showError('La contraseña debe tener al menos 8 caracteres');
                                                    return;
                                                }
                                                updateData.password_hash = await hashPassword(userCredentials.new_password);
                                                updateData.password_plain = userCredentials.new_password;
                                                updateData.password_changed_at = new Date().toISOString();
                                                updateData.password_reset_required = false;
                                            } else if (userCredentials.current_password && userCredentials.current_password.trim() !== '') {
                                                if (userCredentials.current_password.length < 8) {
                                                    showError('La contraseña debe tener al menos 8 caracteres');
                                                    return;
                                                }
                                                updateData.password_hash = await hashPassword(userCredentials.current_password);
                                                updateData.password_plain = userCredentials.current_password;
                                                updateData.password_changed_at = new Date().toISOString();
                                                updateData.password_reset_required = false;
                                            }
                                            const { error: staffError } = await updateWithTenant('staff', currentStaff.id, updateData, tenantId);
                                            if (staffError) throw staffError;
                                            setCurrentUser(prev => ({ ...prev, name: updateData.name ?? prev.name, email: updateData.email ?? prev.email, photo: updateData.photo_url ?? prev.photo }));
                                            setCurrentStaff(prev => prev ? { ...prev, name: updateData.name ?? prev.name, email: updateData.email ?? prev.email, photo_url: updateData.photo_url ?? prev.photo_url } : null);
                                            if (updateData.email) localStorage.setItem('user_email', updateData.email);
                                            if (updateData.name) localStorage.setItem('user_name', updateData.name);
                                            if (updateData.photo_url) localStorage.setItem('user_photo', updateData.photo_url);
                                        }
                                        // Tenant (no staff): actualizar credenciales y resto del tenant (logo ya se guardó arriba si había)
                                        else if (!isMotherVet && currentTenant && !currentUser.isStaff) {
                                            const logoToSave = preferencesTenantLogoRef.current || preferencesTenantLogoUrl || '';
                                            const updateData = {
                                                login_email: userCredentials.login_email && userCredentials.login_email.trim() !== ''
                                                    ? userCredentials.login_email.trim()
                                                    : (currentTenant.login_email || null),
                                                logo_url: logoUpdateFailed ? (currentTenant.logo_url || null) : ((typeof logoToSave === 'string' && logoToSave.trim() !== '') ? logoToSave.trim() : (currentTenant.logo_url || null))
                                            };
                                            if (userCredentials.new_password && userCredentials.new_password.trim() !== '') {
                                                if (userCredentials.new_password !== userCredentials.confirm_password) {
                                                    showError('Las contraseñas no coinciden. Verifica que ambas contraseñas sean iguales.');
                                                    return;
                                                }
                                                if (userCredentials.new_password.length < 8) {
                                                    showError('La contraseña debe tener al menos 8 caracteres');
                                                    return;
                                                }
                                                updateData.password_hash = await hashPassword(userCredentials.new_password);
                                                updateData.password_plain = userCredentials.new_password;
                                                updateData.password_changed_at = new Date().toISOString();
                                                updateData.password_reset_required = false;
                                            } else if (userCredentials.current_password && userCredentials.current_password.trim() !== '') {
                                                if (userCredentials.current_password.length < 8) {
                                                    showError('La contraseña debe tener al menos 8 caracteres');
                                                    return;
                                                }
                                                updateData.password_hash = await hashPassword(userCredentials.current_password);
                                                updateData.password_plain = userCredentials.current_password;
                                                updateData.password_changed_at = new Date().toISOString();
                                                updateData.password_reset_required = false;
                                            }
                                            const { data: updatedTenant, error } = await supabase
                                                .from('tenants')
                                                .update(updateData)
                                                .eq('id', currentTenant.id)
                                                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                                                .single();
                                            if (error) {
                                                if (error.message && (error.message.includes('logo_url') || error.message.includes('column'))) {
                                                    const updateWithoutLogo = { ...updateData };
                                                    delete updateWithoutLogo.logo_url;
                                                    const { data: fallback, error: err2 } = await supabase
                                                        .from('tenants')
                                                        .update(updateWithoutLogo)
                                                        .eq('id', currentTenant.id)
                                                        .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                                                        .single();
                                                    if (err2) throw err2;
                                                    if (fallback && changeTenant) changeTenant(fallback);
                                                    skipGenericSuccessAlert = true;
                                                    alert('✅ Preferencias guardadas. Para que el logo se guarde, ejecuta en Supabase (SQL Editor) el script supabase_tenants_logo_url.sql y vuelve a subir el logo.');
                                                } else {
                                                    throw error;
                                                }
                                            } else {
                                                if (updatedTenant && changeTenant) changeTenant(updatedTenant);
                                            }
                                        }

                                        const passwordChanged = (userCredentials.current_password && userCredentials.current_password.trim() !== '') || 
                                                               (userCredentials.new_password && userCredentials.new_password.trim() !== '');

                                        if (!skipGenericSuccessAlert) {
                                            showSuccess(passwordChanged ? 'Preferencias y contraseña guardadas correctamente.' : 'Preferencias guardadas exitosamente.');
                                        }

                                        setShowPreferencesModal(false);
                                        setShowCurrentPassword(true);
                                        setShowNewPassword(false);
                                        setShowConfirmPassword(false);
                                        
                                        // Recargar credenciales después de guardar
                                        if (passwordChanged) {
                                            if (currentUser.isStaff && currentStaff?.id && tenantId) {
                                                const { data: staffData } = await getTenantQuery('staff', tenantId)
                                                    .select('email, password_plain')
                                                    .eq('id', currentStaff.id)
                                                    .single();
                                                setUserCredentials({
                                                    login_email: staffData?.email || userCredentials.login_email || '',
                                                    current_password: staffData?.password_plain || '',
                                                    current_password_visible: staffData?.password_plain || '',
                                                    new_password: '',
                                                    confirm_password: ''
                                                });
                                            } else if (currentTenant && !isMotherVet) {
                                                const { data: tenantData } = await supabase
                                                    .from('tenants')
                                                    .select('password_plain')
                                                    .eq('id', currentTenant.id)
                                                    .single();
                                                setUserCredentials({
                                                    login_email: userCredentials.login_email || (currentTenant?.login_email || ''),
                                                    current_password: tenantData?.password_plain || '',
                                                    current_password_visible: tenantData?.password_plain || '',
                                                    new_password: '',
                                                    confirm_password: ''
                                                });
                                            }
                                        } else {
                                            setUserCredentials({
                                                login_email: userCredentials.login_email || (currentTenant?.login_email || '') || (currentStaff?.email || ''),
                                                current_password: '',
                                                current_password_visible: '',
                                                new_password: '',
                                                confirm_password: ''
                                            });
                                        }
                                    } catch (error) {
                                        logger.error('Error guardando preferencias:', error);
                                        showError('Error guardando preferencias: ' + error.message);
                                    }
                                }}
                            >
                                <div className="preferences-avatar-section">
                                    <div className="preferences-avatar-container">
                                        <div className="preferences-avatar">
                                            {currentUser.photo ? (
                                                <img src={currentUser.photo} alt={currentUser.name} />
                                            ) : (
                                                currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
                                            )}
                                        </div>
                                        <label className="btn-upload-photo">
                                            <input
                                                type="file"
                                                accept="image/*"
                                                style={{ display: 'none' }}
                                                onChange={(e) => {
                                                    const file = e.target.files[0];
                                                    if (file) {
                                                        const reader = new FileReader();
                                                        reader.onloadend = () => {
                                                            setCurrentUser({ ...currentUser, photo: reader.result });
                                                        };
                                                        reader.readAsDataURL(file);
                                                    }
                                                }}
                                            />
                                            <i className="fi fi-ts-camera"></i> Cambiar Foto
                                        </label>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>Nombre Completo *</label>
                                    <input
                                        type="text"
                                        required
                                        value={currentUser.name}
                                        onChange={(e) => setCurrentUser({ ...currentUser, name: e.target.value })}
                                        placeholder="Tu nombre completo"
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Correo Electrónico *</label>
                                    <input
                                        type="email"
                                        required
                                        value={currentUser.email}
                                        onChange={(e) => setCurrentUser({ ...currentUser, email: e.target.value })}
                                        placeholder="tu@email.com"
                                    />
                                </div>

                                {/* Logo de la veterinaria: solo administradores (no staff) */}
                                {!currentUser.isStaff && currentTenant && (
                                    <>
                                        <div className="form-group-divider">
                                            <h3><i className="fi fi-ts-image"></i> Logo de la veterinaria</h3>
                                        </div>
                                        <div className="preferences-tenant-logo-section">
                                            <div className="preferences-tenant-logo-preview">
                                                {preferencesTenantLogoUrl ? (
                                                    <img src={preferencesTenantLogoUrl} alt="Logo veterinaria" className="preferences-tenant-logo-img" />
                                                ) : (
                                                    <div className="preferences-tenant-logo-placeholder">
                                                        <i className="fi fi-ts-image"></i>
                                                        <span>Sin logo</span>
                                                    </div>
                                                )}
                                            </div>
                                            <label className="preferences-tenant-logo-btn">
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    style={{ display: 'none' }}
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) {
                                                            const reader = new FileReader();
                                                            reader.onloadend = () => {
                                                                const dataUrl = reader.result || '';
                                                                preferencesTenantLogoRef.current = dataUrl;
                                                                setPreferencesTenantLogoUrl(dataUrl);
                                                            };
                                                            reader.readAsDataURL(file);
                                                        }
                                                    }}
                                                />
                                                <i className="fi fi-ts-camera"></i> {preferencesTenantLogoUrl ? 'Cambiar logo' : 'Subir logo'}
                                            </label>
                                            <small style={{ color: 'var(--text-color)', opacity: 0.8, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                                Se usará en facturas, prescripciones enviadas por correo, descargas y en todos los PDF generados. Formatos: PNG, JPG, etc.
                                            </small>
                                        </div>
                                    </>
                                )}

                                {!isMotherVet && currentTenant && (
                                    <>
                                        <div className="form-group-divider">
                                            <h3>Credenciales de Acceso</h3>
                                        </div>

                                        <div className="form-group">
                                            <label>Email de Login *</label>
                                            <input
                                                type="email"
                                                required
                                                value={userCredentials.login_email}
                                                onChange={(e) => setUserCredentials({ ...userCredentials, login_email: e.target.value })}
                                                placeholder="usuario@veterinaria.com"
                                            />
                                            <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                                Este email se usará para iniciar sesión en la aplicación
                                            </small>
                                        </div>

                                        <div className="form-group-divider">
                                            <h3>Gestión de Contraseña</h3>
                                        </div>

                                        <div className="form-group">
                                            <label>Contraseña Actual</label>
                                            <div className="password-input-wrapper">
                                                <input
                                                    type={showCurrentPassword ? 'text' : 'password'}
                                                    value={userCredentials.current_password || ''}
                                                    onChange={(e) => {
                                                        setUserCredentials({ ...userCredentials, current_password: e.target.value });
                                                    }}
                                                    placeholder={userCredentials.current_password ? '' : 'No hay contraseña registrada'}
                                                    style={{
                                                        borderColor: !userCredentials.current_password ? '#f59e0b' : undefined
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    className="btn-toggle-password"
                                                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                                    title={showCurrentPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                                >
                                                    {showCurrentPassword ? (
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                                            <line x1="1" y1="1" x2="23" y2="23"></line>
                                                        </svg>
                                                    ) : (
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                            <circle cx="12" cy="12" r="3"></circle>
                                                        </svg>
                                                    )}
                                                </button>
                                            </div>
                                            <small style={{ 
                                                color: !userCredentials.current_password ? '#f59e0b' : 'var(--text-color)', 
                                                opacity: 0.7, 
                                                fontSize: '0.85rem', 
                                                marginTop: '0.25rem', 
                                                display: 'block' 
                                            }}>
                                                {!userCredentials.current_password 
                                                    ? '⚠️ No hay contraseña registrada en texto plano. Escribe la contraseña que usas para iniciar sesión o establece una nueva más abajo.'
                                                    : 'Tu contraseña actual es visible y editable. Puedes cambiarla directamente aquí o usar el campo de nueva contraseña más abajo.'}
                                            </small>
                                        </div>

                                        <div className="form-group">
                                            <label>Nueva Contraseña</label>
                                            <div className="password-input-wrapper">
                                                <input
                                                    type={showNewPassword ? 'text' : 'password'}
                                                    value={userCredentials.new_password || ''}
                                                    onChange={(e) => {
                                                        setUserCredentials({ ...userCredentials, new_password: e.target.value });
                                                    }}
                                                    placeholder="Deja vacío si no deseas cambiar la contraseña"
                                                />
                                                <button
                                                    type="button"
                                                    className="btn-toggle-password"
                                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                                    title={showNewPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                                >
                                                    {showNewPassword ? (
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                                            <line x1="1" y1="1" x2="23" y2="23"></line>
                                                        </svg>
                                                    ) : (
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                            <circle cx="12" cy="12" r="3"></circle>
                                                        </svg>
                                                    )}
                                                </button>
                                            </div>
                                            <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                                Si deseas cambiar tu contraseña, escribe una nueva aquí.
                                            </small>
                                        </div>

                                        {userCredentials.new_password && (
                                            <div className="form-group">
                                                <label>Confirmar Nueva Contraseña</label>
                                                <div className="password-input-wrapper">
                                                    <input
                                                        type={showConfirmPassword ? 'text' : 'password'}
                                                        value={userCredentials.confirm_password || ''}
                                                        onChange={(e) => {
                                                            setUserCredentials({ ...userCredentials, confirm_password: e.target.value });
                                                        }}
                                                        placeholder="Repite la nueva contraseña"
                                                    />
                                                    <button
                                                        type="button"
                                                        className="btn-toggle-password"
                                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                        title={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                                    >
                                                        {showConfirmPassword ? (
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                                                <line x1="1" y1="1" x2="23" y2="23"></line>
                                                            </svg>
                                                        ) : (
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                                <circle cx="12" cy="12" r="3"></circle>
                                                            </svg>
                                                        )}
                                                    </button>
                                                </div>
                                                <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                                    Confirma la nueva contraseña escribiéndola nuevamente.
                                                </small>
                                            </div>
                                        )}

                                    </>
                                )}

                                {/* Configuración de correo: visible para cualquier usuario con tenant (veterinaria o MotherVet con tenant seleccionado) */}
                                {currentTenant && (
                                    <>
                                        <div className="form-group-divider">
                                            <h3>Configuración de correo</h3>
                                        </div>
                                        <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--text-color)', opacity: 0.85 }}>
                                            Para enviar recordatorios y facturas por correo a clientes.
                                        </p>
                                        <button
                                            type="button"
                                            className="btn-config-avanzada-correo"
                                            onClick={() => { setShowPreferencesModal(false); setShowSmtpConfigModal(true); }}
                                            style={{ padding: '0.75rem 1rem', borderRadius: 8, border: '2px solid rgba(44, 110, 145, 0.4)', background: 'rgba(44, 110, 145, 0.08)', color: 'var(--primary-color)', fontWeight: 600, cursor: 'pointer', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                                        >
                                            <i className="fi fi-ts-envelope"></i> Configuración avanzada de correo
                                        </button>
                                    </>
                                )}

                                {!isMotherVet && getPlanName() && (
                                    <div className="form-group">
                                        <label>Plan Contratado</label>
                                        <div style={{
                                            padding: '1rem',
                                            background: 'linear-gradient(135deg, rgba(44, 110, 145, 0.1) 0%, rgba(255, 111, 0, 0.1) 100%)',
                                            borderRadius: '12px',
                                            border: '2px solid var(--primary-color)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginTop: '0.5rem'
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                <i className="fi fi-ts-crown" style={{ fontSize: '1.5rem', color: 'var(--primary-color)' }}></i>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-color)' }}>
                                                        {getPlanName()}
                                                    </div>
                                                    <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem' }}>
                                                        Plan activo
                                                    </small>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="form-group">
                                    <label>Modo Oscuro</label>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
                                        <button
                                            type="button"
                                            className={`toggle-switch ${isDarkMode ? 'on' : 'off'}`}
                                            onClick={() => setIsDarkMode(!isDarkMode)}
                                            style={{ width: '50px', height: '26px', borderRadius: '13px', border: 'none', cursor: 'pointer', position: 'relative', padding: '2px' }}
                                        >
                                            <div className="toggle-slider" style={{
                                                width: '22px',
                                                height: '22px',
                                                background: 'white',
                                                borderRadius: '50%',
                                                transition: 'transform 0.3s',
                                                transform: isDarkMode ? 'translateX(24px)' : 'translateX(0)'
                                            }}></div>
                                        </button>
                                        <span>{isDarkMode ? 'Activado' : 'Desactivado'}</span>
                                    </div>
                                </div>

                                <div className="modal-footer">
                                    <button type="button" className="btn-cancel" onClick={() => setShowPreferencesModal(false)}>
                                        Cancelar
                                    </button>
                                    <button type="submit" className="btn-save">
                                        <i className="fi fi-ts-check"></i> Guardar Cambios
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Modal Configuración avanzada de correo (mismo diseño que en SSO > Selección Manual) */}
                {showSmtpConfigModal && (
                    <div className="modal-overlay" onClick={() => setShowSmtpConfigModal(false)}>
                        <div className="modal-content modal-smtp-manual" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-header">
                                <h2><i className="fi fi-ts-envelope"></i> Configuración de correo</h2>
                                <button type="button" className="modal-close" onClick={() => setShowSmtpConfigModal(false)} aria-label="Cerrar">
                                    <i className="fi fi-ts-cross"></i>
                                </button>
                            </div>
                            <div className="modal-body-smtp">
                                <SMTPConfigForm
                                    tenantId={tenantId}
                                    embedded={true}
                                    showTitle={false}
                                    onClose={() => setShowSmtpConfigModal(false)}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </main>

            {/* Footer con firma de Soporte Dinámico */}
            <footer className="app-footer">
                <div className="footer-signature">
                    <span className="footer-text">Hecho con</span>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" className="footer-heart">
                        <path d="M17.5,1.917a6.4,6.4,0,0,0-5.5,3.3,6.4,6.4,0,0,0-5.5-3.3A6.8,6.8,0,0,0,0,8.967c0,4.547,4.786,9.513,8.8,12.88a4.974,4.974,0,0,0,6.4,0C19.214,18.48,24,13.514,24,8.967A6.8,6.8,0,0,0,17.5,1.917Z"/>
                    </svg>
                    <span className="footer-text">por</span>
                    <span className="footer-brand">
                        <span className="footer-brand-text-gray">SOPORTE</span>
                        <span className="footer-brand-text-orange"> DINÁMICO</span>
                    </span>
                </div>
            </footer>
        </div>
    );
};

export default AdminDashboard;
