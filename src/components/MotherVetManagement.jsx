import React, { useState, useEffect } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabaseClient';
import { sendEmail } from '../lib/emailService';
import { logger } from '../lib/logger';
import './MotherVetManagement.css';

const MotherVetManagement = () => {
    const { getAllTenants, createTenant, updateTenant, changeTenant, currentTenant } = useTenant();
    const { showSuccess, showError } = useToast();
    const [tenants, setTenants] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showNotificationsModal, setShowNotificationsModal] = useState(false);
    const [selectedTenantForNotifications, setSelectedTenantForNotifications] = useState(null);
    const [editingTenant, setEditingTenant] = useState(null);
    const [showCredentialsModal, setShowCredentialsModal] = useState(false);
    const [selectedTenantForCredentials, setSelectedTenantForCredentials] = useState(null);
    const [credentialsData, setCredentialsData] = useState({
        name: '',
        phone: '',
        email: '',
        login_email: '',
        password: '',
        new_password: '',
        confirm_password: '',
        pricing: {
            plan_monthly: false,
            plan_semiannual: false,
            plan_annual: false,
            discount_percentage: '',
            start_date: '',
            end_date: '',
            notes: ''
        }
    });
    const [showPasswordInModal, setShowPasswordInModal] = useState(false);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false); // Oculto por defecto
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isEditingPassword, setIsEditingPassword] = useState(false);
    const [newTenant, setNewTenant] = useState({
        name: '',
        business_name: '',
        email: '',
        phone: '',
        address: '',
        province: '',
        tax_id: '',
        login_email: '',
        password: ''
    });
    const [generatedPassword, setGeneratedPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // Función para generar contraseña aleatoria
    const generatePassword = () => {
        const length = 12;
        const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
        let password = '';
        for (let i = 0; i < length; i++) {
            password += charset.charAt(Math.floor(Math.random() * charset.length));
        }
        setGeneratedPassword(password);
        setNewTenant({ ...newTenant, password });
        setShowPassword(true);
    };

    // Función simple para hashear contraseña (en producción usar bcrypt)
    const hashPassword = async (password) => {
        // Usar Web Crypto API para crear un hash simple
        const encoder = new TextEncoder();
        const data = encoder.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    };
    const [notificationData, setNotificationData] = useState({
        type: 'billing', // 'billing' o 'promotion'
        subject: '',
        message: '',
        promotion_discount: '',
        promotion_services: [],
        send_date: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        loadTenants();
        
        // Escuchar evento para abrir modal desde el header
        const handleOpenModal = () => {
            setShowCreateModal(true);
        };
        window.addEventListener('openCreateTenantModal', handleOpenModal);
        
        return () => {
            window.removeEventListener('openCreateTenantModal', handleOpenModal);
        };
    }, []);

    const loadTenants = async () => {
        setLoading(true);
        try {
            const { data, error } = await getAllTenants();
            if (error) throw error;
            setTenants(data || []);
        } catch (error) {
            logger.error('Error cargando veterinarias:', error);
            showError('Error cargando veterinarias: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateTenant = async (e) => {
        e.preventDefault();
        
        // Validar que se haya proporcionado email de login y contraseña
        if (!newTenant.login_email || !newTenant.password) {
            showError('Por favor, proporciona un email de login y una contraseña para la veterinaria.');
            return;
        }

        try {
            // Hashear la contraseña antes de guardarla
            const passwordHash = await hashPassword(newTenant.password);
            
            const { data, error } = await createTenant({
                ...newTenant,
                password_hash: passwordHash,
                password_plain: newTenant.password, // Almacenar contraseña en texto plano para que el usuario pueda verla
                password_changed_at: new Date().toISOString(),
                settings: {
                    enabled_services: {
                        appointments: true,
                        patients: true,
                        staff: true,
                        inventory: true,
                        services: true,
                        billing: true,
                        reports: true,
                        cash_closing: true
                    }
                }
            });
            
            if (error) throw error;
            
            // Mostrar información de acceso
            alert(`✅ Veterinaria creada exitosamente!\n\n` +
                  `Email de acceso: ${newTenant.login_email}\n` +
                  `Contraseña: ${newTenant.password}\n\n` +
                  `Guarda esta información de forma segura.`);
            
            setShowCreateModal(false);
            setNewTenant({
                name: '',
                business_name: '',
                email: '',
                phone: '',
                address: '',
                province: '',
                tax_id: '',
                login_email: '',
                password: ''
            });
            setGeneratedPassword('');
            setShowPassword(false);
            loadTenants();
        } catch (error) {
            alert('Error creando veterinaria: ' + error.message);
        }
    };

    const handleToggleService = async (tenantId, service, enabled) => {
        try {
            const tenant = tenants.find(t => t.id === tenantId);
            if (!tenant) return;

            const settings = tenant.settings || {};
            const enabled_services = settings.enabled_services || {};
            enabled_services[service] = enabled;

            const { error } = await updateTenant(tenantId, {
                settings: {
                    ...settings,
                    enabled_services
                }
            });

            if (error) throw error;
            loadTenants();
        } catch (error) {
            showError('Error actualizando servicio: ' + error.message);
        }
    };

    const handleToggleActive = async (tenantId, isActive) => {
        try {
            const { error } = await updateTenant(tenantId, { is_active: isActive });
            if (error) throw error;
            loadTenants();
        } catch (error) {
            showError('Error actualizando estado: ' + error.message);
        }
    };

    const handleDeleteTenant = async (tenant) => {
        const confirmMessage = `¿Estás seguro de que deseas ELIMINAR PERMANENTEMENTE la veterinaria "${tenant.name}"?\n\n` +
                              `⚠️ ADVERTENCIA CRÍTICA: Esta acción es IRREVERSIBLE.\n\n` +
                              `Una vez eliminada:\n` +
                              `• El registro será BORRADO COMPLETAMENTE de la base de datos\n` +
                              `• Ningún usuario de esta veterinaria podrá iniciar sesión\n` +
                              `• El dueño y todo el staff perderán acceso permanentemente\n` +
                              `• La veterinaria desaparecerá de tu panel de gestión\n` +
                              `• NO podrás recuperar esta información\n\n` +
                              `Escribe "ELIMINAR" para confirmar:`;

        const userInput = window.prompt(confirmMessage);
        
        if (userInput !== 'ELIMINAR') {
            return;
        }

        try {
            // Eliminar permanentemente el registro de la base de datos
            const { error } = await supabase
                .from('tenants')
                .delete()
                .eq('id', tenant.id);
            
            if (error) throw error;
            
            showSuccess(`Veterinaria "${tenant.name}" eliminada correctamente.`);
            
            loadTenants();
        } catch (error) {
            logger.error('Error eliminando veterinaria:', error);
            showError('Error al eliminar la veterinaria: ' + error.message);
        }
    };

    const handleAccessTenant = (tenant) => {
        if (window.confirm(`¿Acceder a la aplicación de ${tenant.name}?`)) {
            changeTenant(tenant);
        }
    };

    // Generar nueva contraseña para veterinaria existente
    const generateNewPassword = () => {
        const length = 12;
        const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
        let password = '';
        for (let i = 0; i < length; i++) {
            password += charset.charAt(Math.floor(Math.random() * charset.length));
        }
        setCredentialsData({ ...credentialsData, new_password: password });
        setShowPasswordInModal(true);
    };

    // Abrir modal de gestión de credenciales
    const handleOpenCredentials = async (tenant) => {
        setSelectedTenantForCredentials(tenant);
        
        // Cargar siempre password_plain desde la base de datos para asegurarnos de tener el valor más actualizado
        let passwordPlain = '';
        if (tenant.id) {
            try {
                const { data: tenantData, error } = await supabase
                    .from('tenants')
                    .select('password_plain, login_email')
                    .eq('id', tenant.id)
                    .single();
                
                if (error) {
                    logger.error('Error cargando contraseña desde BD:', error);
                    // Si hay error, intentar usar el valor del tenant si existe
                    passwordPlain = tenant.password_plain || '';
                } else if (tenantData) {
                    passwordPlain = tenantData.password_plain || '';
                    logger.debug('Contraseña cargada para tenant:', tenant.name, 'Contraseña:', passwordPlain ? '***' : '(vacía)');
                }
            } catch (error) {
                logger.error('Error cargando contraseña:', error);
                // Si hay error, intentar usar el valor del tenant si existe
                passwordPlain = tenant.password_plain || '';
            }
        } else {
            // Si no hay ID, usar el valor del tenant directamente
            passwordPlain = tenant.password_plain || '';
        }
        
        const pricing = tenant.settings?.pricing || {};
        setCredentialsData({
            name: tenant.name || '',
            phone: tenant.phone || '',
            email: tenant.email || '',
            login_email: tenant.login_email || '',
            password: passwordPlain, // Cargar contraseña en texto plano
            new_password: '',
            confirm_password: '',
            pricing: {
                plan_monthly: pricing.plan_monthly || false,
                plan_semiannual: pricing.plan_semiannual || false,
                plan_annual: pricing.plan_annual || false,
                discount_percentage: pricing.discount_percentage || '',
                start_date: pricing.start_date || '',
                end_date: pricing.end_date || '',
                notes: pricing.notes || ''
            }
        });
        setShowPasswordInModal(false);
        setShowCurrentPassword(true); // Visible por defecto para que el usuario pueda ver su contraseña
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setIsEditingPassword(false);
        setShowCredentialsModal(true);
    };

    // Función para obtener el estado de la promoción
    const getPromotionStatus = (startDate, endDate) => {
        if (!startDate || !endDate) return null;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        if (today < start) {
            return { status: 'upcoming', label: 'Próxima', color: '#3b82f6' };
        } else if (today >= start && today <= end) {
            const daysUntilEnd = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
            if (daysUntilEnd <= 7) {
                return { status: 'expiring', label: `Expira en ${daysUntilEnd} día(s)`, color: '#f59e0b' };
            }
            return { status: 'active', label: 'Activa', color: '#10b981' };
        } else {
            return { status: 'expired', label: 'Expirada', color: '#ef4444' };
        }
    };

    // Guardar cambios de credenciales
    const handleSaveCredentials = async (e) => {
        e.preventDefault();
        
        if (!selectedTenantForCredentials) return;

        // Validar fechas
        if (credentialsData.pricing.start_date && credentialsData.pricing.end_date) {
            const startDate = new Date(credentialsData.pricing.start_date);
            const endDate = new Date(credentialsData.pricing.end_date);
            
            if (endDate < startDate) {
                showError('La fecha de fin debe ser posterior a la fecha de inicio');
                return;
            }
        }

        try {
            const updateData = {
                name: credentialsData.name || selectedTenantForCredentials.name,
                phone: credentialsData.phone || null,
                email: credentialsData.email || null,
                login_email: credentialsData.login_email || null
            };

            // Priorizar el campo de nueva contraseña si está lleno
            if (credentialsData.new_password && credentialsData.new_password.trim() !== '') {
                // Validar que las contraseñas coincidan
                if (credentialsData.new_password !== credentialsData.confirm_password) {
                    alert('Las contraseñas no coinciden. Por favor, verifica que ambas contraseñas sean iguales.');
                    return;
                }
                
                // Validar que la contraseña tenga al menos 8 caracteres
                if (credentialsData.new_password.length < 8) {
                    alert('La contraseña debe tener al menos 8 caracteres');
                    return;
                }
                
                // Hashear y actualizar la nueva contraseña
                const passwordHash = await hashPassword(credentialsData.new_password);
                updateData.password_hash = passwordHash;
                updateData.password_plain = credentialsData.new_password; // Guardar también en texto plano
                updateData.password_changed_at = new Date().toISOString();
                logger.debug('Guardando nueva contraseña desde campo "Nueva Contraseña"');
            }
            // Si no hay nueva contraseña pero se cambió la contraseña actual directamente
            else if (credentialsData.password && credentialsData.password.trim() !== '') {
                // Validar que la contraseña tenga al menos 8 caracteres
                if (credentialsData.password.length < 8) {
                    showError('La contraseña debe tener al menos 8 caracteres');
                    return;
                }
                
                // Hashear y actualizar la contraseña
                const passwordHash = await hashPassword(credentialsData.password);
                updateData.password_hash = passwordHash;
                updateData.password_plain = credentialsData.password; // Guardar también en texto plano
                updateData.password_changed_at = new Date().toISOString();
                logger.debug('Guardando contraseña desde campo "Contraseña Actual"');
            }

            // Actualizar configuración de precios en settings
            const currentSettings = selectedTenantForCredentials.settings || {};
            const updatedSettings = {
                ...currentSettings,
                pricing: credentialsData.pricing
            };
            updateData.settings = updatedSettings;

            logger.debug('Datos a actualizar:', {
                ...updateData,
                password_hash: updateData.password_hash ? '***HASH***' : 'no se actualiza'
            });

            logger.debug('Actualizando tenant con datos:', {
                id: selectedTenantForCredentials.id,
                password_plain: updateData.password_plain ? '***' : '(vacío)',
                tiene_password_hash: !!updateData.password_hash
            });
            
            const { data: updatedTenant, error } = await supabase
                .from('tenants')
                .update(updateData)
                .eq('id', selectedTenantForCredentials.id)
                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, password_plain, is_active, settings, created_at, updated_at')
                .single();
            
            if (error) {
                logger.error('Error actualizando tenant:', error);
                throw error;
            }
            
            logger.debug('Tenant actualizado exitosamente. Contraseña guardada:', updatedTenant?.password_plain ? 'Sí' : 'No');

            if (error) {
                logger.error('Error actualizando tenant:', error);
                throw error;
            }

            logger.debug('Tenant actualizado exitosamente:', updatedTenant);

            // Si el tenant actualizado es el tenant actual, actualizarlo en el contexto
            if (changeTenant && updatedTenant && currentTenant && currentTenant.id === updatedTenant.id) {
                changeTenant(updatedTenant);
            }

            const passwordChanged = (credentialsData.password && credentialsData.password.trim() !== '') || 
                                   (credentialsData.new_password && credentialsData.new_password.trim() !== '');
            
            showSuccess(passwordChanged ? 'Información y contraseña actualizadas correctamente.' : 'Información actualizada exitosamente.');

            setShowCredentialsModal(false);
            setSelectedTenantForCredentials(null);
            setCredentialsData({ 
                name: '', 
                phone: '', 
                email: '',
                login_email: '', 
                password: '', 
                new_password: '',
                confirm_password: '',
                pricing: {
                    plan_monthly: false,
                    plan_semiannual: false,
                    plan_annual: false,
                    discount_percentage: '',
                    start_date: '',
                    end_date: '',
                    notes: ''
                }
            });
            setShowPasswordInModal(false);
            setShowCurrentPassword(false);
            setShowNewPassword(false);
            setShowConfirmPassword(false);
            setIsEditingPassword(false);
            loadTenants();
        } catch (error) {
            logger.error('Error actualizando credenciales:', error);
            showError('Error actualizando credenciales: ' + error.message);
        }
    };

    const handleOpenNotifications = (tenant) => {
        setSelectedTenantForNotifications(tenant);
        setNotificationData({
            type: 'billing',
            subject: '',
            message: '',
            promotion_discount: '',
            promotion_services: [],
            send_date: new Date().toISOString().split('T')[0]
        });
        setShowNotificationsModal(true);
    };

    const handleSendNotification = async (e) => {
        e.preventDefault();
        if (!selectedTenantForNotifications) return;

        // Validar que la veterinaria tenga email
        if (!selectedTenantForNotifications.email) {
            showError('Esta veterinaria no tiene correo registrado. Actualiza la información de contacto primero.');
            return;
        }

        try {
            const notificationType = notificationData.type === 'billing' ? 'Notificación de Cobro' : 'Promoción';
            
            // Construir el contenido del email en HTML
            let emailBody = `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
                    <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <div style="text-align: center; margin-bottom: 30px;">
                            <h1 style="color: #2c6e91; margin: 0;">FOXY VMS</h1>
                        </div>
                        <h2 style="color: #2c6e91; border-bottom: 2px solid #ff6f00; padding-bottom: 10px;">${notificationData.subject}</h2>
                        <div style="color: #333; line-height: 1.8; margin: 20px 0;">
                            ${notificationData.message.replace(/\n/g, '<br>')}
                        </div>
            `;

            if (notificationData.type === 'promotion') {
                if (notificationData.promotion_discount) {
                    emailBody += `
                        <div style="background: linear-gradient(135deg, #ff6f00, #ff8f00); color: white; padding: 20px; border-radius: 10px; text-align: center; margin: 20px 0;">
                            <p style="margin: 0; font-size: 0.9em; opacity: 0.9;">DESCUENTO ESPECIAL</p>
                            <p style="margin: 5px 0 0; font-size: 2em; font-weight: bold;">${notificationData.promotion_discount}%</p>
                        </div>
                    `;
                }
                if (notificationData.promotion_services && notificationData.promotion_services.length > 0) {
                    emailBody += `
                        <div style="background-color: #f9f9f9; padding: 15px; border-radius: 8px; margin: 20px 0;">
                            <p style="margin: 0 0 10px; color: #2c6e91; font-weight: bold;">Servicios incluidos:</p>
                            <ul style="margin: 0; padding-left: 20px; color: #333;">
                                ${notificationData.promotion_services.map(service => `<li>${service}</li>`).join('')}
                            </ul>
                        </div>
                    `;
                }
            }

            emailBody += `
                        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                        <p style="color: #666; font-size: 0.85em; text-align: center; margin: 0;">
                            Este es un mensaje automático de Foxy VMS<br>
                            Fecha: ${formatDateDDMMYYYY(notificationData.send_date)}
                        </p>
                    </div>
                </div>
            `;

            // Enviar por configuración SMTP (backend vía /api/send-email, Vite proxy a 127.0.0.1:3001)
            let emailSent = false;
            try {
                const result = await sendEmail({
                    tenant_id: selectedTenantForNotifications.id,
                    to_email: selectedTenantForNotifications.email,
                    subject: notificationData.subject,
                    html: emailBody,
                    email_type: 'custom'
                });
                emailSent = result.success;
            } catch (functionErr) {
                logger.warn('Envío por SMTP no disponible o error:', functionErr);
            }

            // Guardar notificación en la base de datos
            const notificationRecord = {
                tenant_id: selectedTenantForNotifications.id,
                type: notificationData.type,
                subject: notificationData.subject,
                message: notificationData.message,
                promotion_discount: notificationData.promotion_discount ? parseFloat(notificationData.promotion_discount) : null,
                promotion_services: notificationData.promotion_services && notificationData.promotion_services.length > 0 
                    ? notificationData.promotion_services 
                    : null,
                send_date: notificationData.send_date,
                status: emailSent ? 'sent' : 'pending',
                recipient_email: selectedTenantForNotifications.email,
                sent_at: emailSent ? new Date().toISOString() : null
            };

            const { error: dbError } = await supabase
                .from('tenant_notifications')
                .insert([notificationRecord]);

            if (dbError) {
                // Si la tabla no existe, mostrar mensaje pero continuar
                logger.warn('Error guardando notificación en BD:', dbError);
                
                if (emailSent) {
                    showSuccess(`${notificationType} enviada a ${selectedTenantForNotifications.email}`);
                } else {
                    // Abrir cliente de email como fallback
                    const emailSubject = encodeURIComponent(notificationData.subject);
                    const emailBodyText = encodeURIComponent(
                        notificationData.message + 
                        (notificationData.type === 'promotion' && notificationData.promotion_discount 
                            ? `\n\nDescuento: ${notificationData.promotion_discount}%` 
                            : '') +
                        (notificationData.type === 'promotion' && notificationData.promotion_services?.length > 0
                            ? `\nServicios: ${notificationData.promotion_services.join(', ')}`
                            : '')
                    );
                    window.location.href = `mailto:${selectedTenantForNotifications.email}?subject=${emailSubject}&body=${emailBodyText}`;
                    
                    alert(`📧 ${notificationType} preparada.\n\n` +
                          `Se abrirá tu cliente de correo para enviar a:\n${selectedTenantForNotifications.email}\n\n` +
                          `Nota: Para envío automático, configura el correo SMTP del tenant en Preferencias y asegúrate de que el backend esté en marcha.`);
                }
            } else {
                if (emailSent) {
                    alert(`✅ ${notificationType} enviada y guardada exitosamente a:\n${selectedTenantForNotifications.email}`);
                } else {
                    alert(`📝 ${notificationType} guardada y programada para envío a:\n${selectedTenantForNotifications.email}\n\n` +
                          `La notificación se enviará automáticamente en la fecha programada.`);
                }
            }
            
            setShowNotificationsModal(false);
            setSelectedTenantForNotifications(null);
            setNotificationData({
                type: 'billing',
                subject: '',
                message: '',
                promotion_discount: '',
                promotion_services: [],
                send_date: new Date().toISOString().split('T')[0]
            });
        } catch (error) {
            logger.error('Error enviando notificación:', error);
            showError('Error enviando notificación: ' + error.message);
        }
    };

    const services = [
        { key: 'appointments', label: 'Agenda de Citas', icon: 'fi-ts-calendar-clock' },
        { key: 'patients', label: 'Pacientes y Dueños', icon: 'fi-ts-users-medical' },
        { key: 'staff', label: 'Staff Clínico', icon: 'fi-ts-user-md' },
        { key: 'inventory', label: 'Inventario', icon: 'fi-ts-boxes' },
        { key: 'services', label: 'Servicios', icon: 'fi-ts-clipboard-list' },
        { key: 'billing', label: 'Facturación', icon: 'fi-ts-file-invoice-dollar' },
        { key: 'reports', label: 'Inteligencia de Negocio', icon: 'fi-ts-chart-bar' },
        { key: 'cash_closing', label: 'Cierre de Caja', icon: 'fi-ts-cash-register' }
    ];

    if (loading) {
        return (
            <div className="mothervet-loading">
                <i className="fi fi-ts-spinner"></i>
                <p>Cargando veterinarias...</p>
            </div>
        );
    }

    return (
        <div className="mothervet-management">
            <div className="mothervet-header">
                <div className="mothervet-header-content">
                    <h1>
                        <i className="fi fi-ts-crown"></i>
                        <span>Gestión de Veterinarias</span>
                    </h1>
                    <p>Administra todas las veterinarias registradas en Foxy VMS</p>
                </div>
            </div>

            <div className="tenants-grid">
                {tenants.map((tenant) => {
                    const enabledServices = tenant.settings?.enabled_services || {};
                    const isActive = tenant.is_active !== false;

                    return (
                        <div key={tenant.id} className={`tenant-card ${!isActive ? 'inactive' : ''}`}>
                            <div className="tenant-card-header">
                                <div className="tenant-card-info" style={{ cursor: 'pointer' }} onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenCredentials(tenant);
                                }}>
                                    <h3>{tenant.name}</h3>
                                    {tenant.business_name && tenant.business_name !== tenant.name && (
                                        <p className="tenant-business">{tenant.business_name}</p>
                                    )}
                                    <div className="tenant-status">
                                        <span className={`status-badge ${isActive ? 'active' : 'inactive'}`}>
                                            {isActive ? 'Activa' : 'Inactiva'}
                                        </span>
                                    </div>
                                </div>
                                <div className="tenant-card-actions">
                                    <button
                                        type="button"
                                        className="btn-credentials"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenCredentials(tenant);
                                        }}
                                        title="Gestionar Credenciales"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                            <path d="M12,24c-1.624,0-3.145-.755-4.128-2.035-1.6,.208-3.209-.332-4.357-1.48s-1.689-2.757-1.48-4.357c-1.279-.983-2.034-2.503-2.034-4.128s.755-3.145,2.034-4.128c-.209-1.6,.332-3.209,1.48-4.357,1.148-1.149,2.758-1.692,4.357-1.48,.983-1.28,2.504-2.035,4.128-2.035s3.145,.755,4.128,2.035c1.598-.212,3.208,.331,4.357,1.48s1.689,2.757,1.48,4.357c1.279,.983,2.034,2.503,2.034,4.128s-.755,3.145-2.034,4.128c.209,1.6-.332,3.209-1.48,4.357-1.149,1.148-2.76,1.688-4.357,1.48-.983,1.28-2.504,2.035-4.128,2.035Zm-3.674-3.132l.185,.274c.785,1.163,2.089,1.857,3.489,1.857s2.704-.694,3.489-1.857l.185-.274,.325,.063c1.374,.268,2.788-.164,3.779-1.153,.99-.99,1.421-2.403,1.153-3.78l-.062-.325,.274-.185c1.162-.784,1.856-2.088,1.856-3.488s-.694-2.704-1.856-3.488l-.274-.185,.062-.325c.268-1.377-.163-2.791-1.153-3.78-.991-.99-2.405-1.421-3.779-1.153l-.325,.063-.185-.274c-.785-1.163-2.089-1.857-3.489-1.857s-2.704,.694-3.489,1.857l-.185,.274-.325-.063c-1.373-.269-2.789,.164-3.779,1.153s-1.421,2.403-1.153,3.78l.062,.325-.274,.185c-1.162,.784-1.856,2.088-1.856,3.488s.694,2.704,1.856,3.488l.274,.185-.062,.325c-.268,1.377,.163,2.791,1.153,3.78s2.406,1.421,3.779,1.153l.325-.063Zm3.231-6.305l5.793-5.707-.701-.712-5.796,5.709c-.194,.195-.511,.195-.713-.005l-2.793-2.707-.695,.718,2.787,2.702c.293,.293,.678,.439,1.062,.439s.767-.146,1.057-.437Z"/>
                                        </svg>
                                    </button>
                                    <button
                                        className="btn-notifications"
                                        onClick={() => handleOpenNotifications(tenant)}
                                        title="Notificaciones y Promociones"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                            <path d="M22.859,13.662l-1.898-6.836C19.844,2.807,16.151,0,11.979,0,7.577,0,3.835,3.002,2.885,7.28l-1.766,6.635c-.331,1.487,.026,3.023,.98,4.215,.955,1.188,2.376,1.87,3.9,1.87h1.122c.47,2.305,2.48,4,4.878,4s4.408-1.695,4.878-4h1.164c1.576,0,3.027-.72,3.981-1.975,.954-1.254,1.258-2.844,.836-4.363Zm-10.859,9.338c-1.849,0-3.414-1.258-3.861-3h7.723c-.448,1.742-2.012,3-3.861,3Zm9.227-5.58c-.763,1.004-1.924,1.58-3.185,1.58H6c-1.22,0-2.357-.546-3.12-1.496-.764-.952-1.049-2.182-.789-3.352l1.766-6.636C4.709,3.68,8.049,1,11.979,1c3.724,0,7.021,2.506,8.017,6.094l1.898,6.836c.338,1.216,.094,2.487-.668,3.49Z"/>
                                        </svg>
                                    </button>
                                    <button
                                        className="btn-access"
                                        onClick={() => handleAccessTenant(tenant)}
                                        title="Acceder a esta veterinaria"
                                    >
                                        <i className="fi fi-ts-arrow-right"></i>
                                    </button>
                                    <button
                                        className={`btn-toggle ${isActive ? 'active' : ''}`}
                                        onClick={() => handleToggleActive(tenant.id, !isActive)}
                                        title={isActive ? 'Desactivar' : 'Activar'}
                                    >
                                        <i className={`fi ${isActive ? 'fi-ts-toggle-on' : 'fi-ts-toggle-off'}`}></i>
                                    </button>
                                    <button
                                        className="btn-delete-tenant"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteTenant(tenant);
                                        }}
                                        title="Eliminar Veterinaria"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6"></polyline>
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                            <line x1="10" y1="11" x2="10" y2="17"></line>
                                            <line x1="14" y1="11" x2="14" y2="17"></line>
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            <div className="tenant-card-details">
                                {tenant.login_email && (
                                    <div className="detail-item detail-item-access">
                                        <i className="fi fi-ts-key"></i>
                                        <span><strong>Acceso:</strong> {tenant.login_email}</span>
                                    </div>
                                )}
                                {tenant.email && (
                                    <div className="detail-item">
                                        <i className="fi fi-ts-envelope"></i>
                                        <span>{tenant.email}</span>
                                    </div>
                                )}
                                {tenant.phone && (
                                    <div className="detail-item">
                                        <i className="fi fi-ts-phone"></i>
                                        <span>{tenant.phone}</span>
                                    </div>
                                )}
                                {tenant.province && (
                                    <div className="detail-item">
                                        <i className="fi fi-ts-map-marker"></i>
                                        <span>Provincia {tenant.province}</span>
                                    </div>
                                )}
                            </div>

                            <div className="tenant-services">
                                <h4>Servicios Habilitados</h4>
                                <div className="services-grid">
                                    {services.map((service) => {
                                        const enabled = enabledServices[service.key] !== false;
                                        return (
                                            <div key={service.key} className="service-toggle">
                                                <i className={`fi ${service.icon}`}></i>
                                                <span>{service.label}</span>
                                                <label className="checkbox-wrapper">
                                                    <input
                                                        type="checkbox"
                                                        checked={enabled}
                                                        onChange={() => handleToggleService(tenant.id, service.key, !enabled)}
                                                        title={enabled ? 'Desactivar' : 'Activar'}
                                                    />
                                                    <span className="checkbox-custom"></span>
                                                </label>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {showNotificationsModal && selectedTenantForNotifications && (
                <div className="modal-overlay" onClick={() => setShowNotificationsModal(false)}>
                    <div className="modal-content modal-notifications" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                    <path d="M22.859,13.662l-1.898-6.836C19.844,2.807,16.151,0,11.979,0,7.577,0,3.835,3.002,2.885,7.28l-1.766,6.635c-.331,1.487,.026,3.023,.98,4.215,.955,1.188,2.376,1.87,3.9,1.87h1.122c.47,2.305,2.48,4,4.878,4s4.408-1.695,4.878-4h1.164c1.576,0,3.027-.72,3.981-1.975,.954-1.254,1.258-2.844,.836-4.363Zm-10.859,9.338c-1.849,0-3.414-1.258-3.861-3h7.723c-.448,1.742-2.012,3-3.861,3Zm9.227-5.58c-.763,1.004-1.924,1.58-3.185,1.58H6c-1.22,0-2.357-.546-3.12-1.496-.764-.952-1.049-2.182-.789-3.352l1.766-6.636C4.709,3.68,8.049,1,11.979,1c3.724,0,7.021,2.506,8.017,6.094l1.898,6.836c.338,1.216,.094,2.487-.668,3.49Z"/>
                                </svg>
                                Notificaciones y Promociones
                            </h2>
                            <button className="modal-close" onClick={() => setShowNotificationsModal(false)}>
                                <i className="fi fi-ts-cross"></i>
                            </button>
                        </div>
                        <div className="modal-notifications-header">
                            <p><strong>Veterinaria:</strong> {selectedTenantForNotifications.name}</p>
                        </div>
                        <form onSubmit={handleSendNotification} className="modal-form">
                            <div className="form-group">
                                <label>Tipo de Notificación *</label>
                                <select
                                    value={notificationData.type}
                                    onChange={(e) => setNotificationData({ ...notificationData, type: e.target.value })}
                                    required
                                >
                                    <option value="billing">Notificación de Cobro</option>
                                    <option value="promotion">Promoción</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Asunto *</label>
                                <input
                                    type="text"
                                    required
                                    value={notificationData.subject}
                                    onChange={(e) => setNotificationData({ ...notificationData, subject: e.target.value })}
                                    placeholder={notificationData.type === 'billing' ? 'Ej: Recordatorio de pago mensual' : 'Ej: Promoción especial de verano'}
                                />
                            </div>

                            <div className="form-group">
                                <label>Mensaje *</label>
                                <textarea
                                    required
                                    rows="6"
                                    value={notificationData.message}
                                    onChange={(e) => setNotificationData({ ...notificationData, message: e.target.value })}
                                    placeholder={notificationData.type === 'billing' 
                                        ? 'Escribe el mensaje de recordatorio de cobro...' 
                                        : 'Escribe los detalles de la promoción...'}
                                    style={{
                                        width: '100%',
                                        padding: '0.85rem',
                                        border: '1px solid var(--glass-border)',
                                        borderRadius: '10px',
                                        background: 'var(--white)',
                                        color: 'var(--text-color)',
                                        fontSize: '0.95rem',
                                        fontFamily: 'inherit',
                                        resize: 'vertical'
                                    }}
                                />
                            </div>

                            {notificationData.type === 'promotion' && (
                                <>
                                    <div className="form-group">
                                        <label>Descuento (%)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            max="100"
                                            value={notificationData.promotion_discount}
                                            onChange={(e) => setNotificationData({ ...notificationData, promotion_discount: e.target.value })}
                                            placeholder="Ej: 20"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Servicios Incluidos (opcional)</label>
                                        <input
                                            type="text"
                                            value={notificationData.promotion_services.join(', ')}
                                            onChange={(e) => setNotificationData({ 
                                                ...notificationData, 
                                                promotion_services: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                                            })}
                                            placeholder="Ej: Consulta General, Vacunación, Grooming"
                                        />
                                    </div>
                                </>
                            )}

                            <div className="form-group">
                                <label>Fecha de Envío *</label>
                                <input
                                    type="date"
                                    required
                                    value={notificationData.send_date}
                                    onChange={(e) => setNotificationData({ ...notificationData, send_date: e.target.value })}
                                    min={new Date().toISOString().split('T')[0]}
                                />
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn-cancel" onClick={() => setShowNotificationsModal(false)}>
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-save">
                                    <i className="fi fi-ts-paper-plane"></i> Enviar Notificación
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showCredentialsModal && selectedTenantForCredentials && (
                <div className="modal-overlay" onClick={() => setShowCredentialsModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" style={{ marginRight: '0.5rem', verticalAlign: 'middle' }}>
                                    <path d="M12,24c-1.624,0-3.145-.755-4.128-2.035-1.6,.208-3.209-.332-4.357-1.48s-1.689-2.757-1.48-4.357c-1.279-.983-2.034-2.503-2.034-4.128s.755-3.145,2.034-4.128c-.209-1.6,.332-3.209,1.48-4.357,1.148-1.149,2.758-1.692,4.357-1.48,.983-1.28,2.504-2.035,4.128-2.035s3.145,.755,4.128,2.035c1.598-.212,3.208,.331,4.357,1.48s1.689,2.757,1.48,4.357c1.279,.983,2.034,2.503,2.034,4.128s-.755,3.145-2.034,4.128c.209,1.6-.332,3.209-1.48,4.357-1.149,1.148-2.76,1.688-4.357,1.48-.983,1.28-2.504,2.035-4.128,2.035Zm-3.674-3.132l.185,.274c.785,1.163,2.089,1.857,3.489,1.857s2.704-.694,3.489-1.857l.185-.274,.325,.063c1.374,.268,2.788-.164,3.779-1.153,.99-.99,1.421-2.403,1.153-3.78l-.062-.325,.274-.185c1.162-.784,1.856-2.088,1.856-3.488s-.694-2.704-1.856-3.488l-.274-.185,.062-.325c.268-1.377-.163-2.791-1.153-3.78-.991-.99-2.405-1.421-3.779-1.153l-.325,.063-.185-.274c-.785-1.163-2.089-1.857-3.489-1.857s-2.704,.694-3.489,1.857l-.185,.274-.325-.063c-1.373-.269-2.789,.164-3.779,1.153s-1.421,2.403-1.153,3.78l.062,.325-.274,.185c-1.162,.784-1.856,2.088-1.856,3.488s.694,2.704,1.856,3.488l.274,.185-.062,.325c-.268,1.377,.163,2.791,1.153,3.78s2.406,1.421,3.779,1.153l.325-.063Zm3.231-6.305l5.793-5.707-.701-.712-5.796,5.709c-.194,.195-.511,.195-.713-.005l-2.793-2.707-.695,.718,2.787,2.702c.293,.293,.678,.439,1.062,.439s.767-.146,1.057-.437Z"/>
                                </svg>
                                Gestionar Credenciales
                            </h2>
                            <button className="modal-close" onClick={() => setShowCredentialsModal(false)}>
                                <i className="fi fi-ts-cross"></i>
                            </button>
                        </div>
                        <form onSubmit={handleSaveCredentials} className="modal-form" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
                            <div className="form-group-divider">
                                <h3>Información de la Veterinaria</h3>
                            </div>

                            <div className="form-group">
                                <label>Nombre de la Veterinaria *</label>
                                <input
                                    type="text"
                                    required
                                    value={credentialsData.name}
                                    onChange={(e) => setCredentialsData({ ...credentialsData, name: e.target.value })}
                                    placeholder="Nombre de la veterinaria"
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Teléfono</label>
                                    <input
                                        type="tel"
                                        value={credentialsData.phone}
                                        onChange={(e) => setCredentialsData({ ...credentialsData, phone: e.target.value })}
                                        placeholder="Teléfono de contacto"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Correo Electrónico</label>
                                    <input
                                        type="email"
                                        value={credentialsData.email}
                                        onChange={(e) => setCredentialsData({ ...credentialsData, email: e.target.value })}
                                        placeholder="correo@veterinaria.com"
                                    />
                                </div>
                            </div>

                            <div className="form-group-divider">
                                <h3>Credenciales de Acceso</h3>
                            </div>

                            <div className="form-group">
                                <label>Email de Login *</label>
                                <input
                                    type="email"
                                    required
                                    value={credentialsData.login_email}
                                    onChange={(e) => setCredentialsData({ ...credentialsData, login_email: e.target.value })}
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
                                        value={credentialsData.password || ''}
                                        onChange={(e) => {
                                            setCredentialsData({ ...credentialsData, password: e.target.value });
                                        }}
                                        placeholder={credentialsData.password ? '' : 'Escribe la contraseña actual o establece una nueva'}
                                        style={{
                                            borderColor: !credentialsData.password ? '#f59e0b' : undefined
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
                                    color: !credentialsData.password ? '#f59e0b' : 'var(--text-color)', 
                                    opacity: 0.7, 
                                    fontSize: '0.85rem', 
                                    marginTop: '0.25rem', 
                                    display: 'block' 
                                }}>
                                    {!credentialsData.password 
                                        ? '⚠️ No hay contraseña registrada en texto plano. Escribe la contraseña que usas para iniciar sesión o establece una nueva más abajo.'
                                        : 'Tu contraseña actual es visible y editable. Puedes cambiarla directamente aquí o usar el campo de nueva contraseña más abajo.'}
                                </small>
                            </div>

                            <div className="form-group">
                                <label>Nueva Contraseña</label>
                                <div className="password-input-wrapper">
                                    <input
                                        type={showNewPassword ? 'text' : 'password'}
                                        value={credentialsData.new_password || ''}
                                        onChange={(e) => {
                                            setCredentialsData({ ...credentialsData, new_password: e.target.value });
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

                            {credentialsData.new_password && (
                                <div className="form-group">
                                    <label>Confirmar Nueva Contraseña</label>
                                    <div className="password-input-wrapper">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            value={credentialsData.confirm_password || ''}
                                            onChange={(e) => {
                                                setCredentialsData({ ...credentialsData, confirm_password: e.target.value });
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

                            <div className="form-group-divider">
                                <h3>Configuración de Precios y Planes</h3>
                            </div>

                            <div className="form-group">
                                <label style={{ marginBottom: '1rem', display: 'block', fontWeight: 600, color: 'var(--text-color)' }}>
                                    Seleccionar Planes Disponibles
                                </label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '1rem', background: 'rgba(44, 110, 145, 0.05)', borderRadius: '10px', border: `2px solid ${credentialsData.pricing.plan_monthly ? 'var(--primary-color)' : 'transparent'}` }}>
                                        <input
                                            type="checkbox"
                                            checked={credentialsData.pricing.plan_monthly}
                                            onChange={(e) => setCredentialsData({ 
                                                ...credentialsData, 
                                                pricing: { ...credentialsData.pricing, plan_monthly: e.target.checked }
                                            })}
                                            style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                                        />
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontWeight: 600, fontSize: '1rem' }}>Plan Mensual</span>
                                                <span style={{ fontWeight: 700, color: 'var(--primary-color)', fontSize: '1.1rem' }}>$10 USD/mes</span>
                                            </div>
                                            <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', display: 'block', marginTop: '0.25rem' }}>
                                                Clientes nuevos: Primer mes gratis
                                            </small>
                                        </div>
                                    </label>

                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '1rem', background: 'rgba(44, 110, 145, 0.05)', borderRadius: '10px', border: `2px solid ${credentialsData.pricing.plan_semiannual ? 'var(--primary-color)' : 'transparent'}` }}>
                                        <input
                                            type="checkbox"
                                            checked={credentialsData.pricing.plan_semiannual}
                                            onChange={(e) => setCredentialsData({ 
                                                ...credentialsData, 
                                                pricing: { ...credentialsData.pricing, plan_semiannual: e.target.checked }
                                            })}
                                            style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                                        />
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontWeight: 600, fontSize: '1rem' }}>Plan Semestral</span>
                                                <span style={{ fontWeight: 700, color: 'var(--primary-color)', fontSize: '1.1rem' }}>$50 USD/6 meses</span>
                                            </div>
                                            <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', display: 'block', marginTop: '0.25rem' }}>
                                                Clientes nuevos: Primer mes gratis
                                            </small>
                                        </div>
                                    </label>

                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '1rem', background: 'rgba(44, 110, 145, 0.05)', borderRadius: '10px', border: `2px solid ${credentialsData.pricing.plan_annual ? 'var(--primary-color)' : 'transparent'}` }}>
                                        <input
                                            type="checkbox"
                                            checked={credentialsData.pricing.plan_annual}
                                            onChange={(e) => setCredentialsData({ 
                                                ...credentialsData, 
                                                pricing: { ...credentialsData.pricing, plan_annual: e.target.checked }
                                            })}
                                            style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                                        />
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontWeight: 600, fontSize: '1rem' }}>Plan Anual</span>
                                                <span style={{ fontWeight: 700, color: 'var(--primary-color)', fontSize: '1.1rem' }}>$100 USD/año</span>
                                            </div>
                                            <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', display: 'block', marginTop: '0.25rem' }}>
                                                Clientes nuevos: Primeros 2 meses gratis
                                            </small>
                                        </div>
                                    </label>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Descuento Adicional (%)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    value={credentialsData.pricing.discount_percentage}
                                    onChange={(e) => setCredentialsData({ 
                                        ...credentialsData, 
                                        pricing: { ...credentialsData.pricing, discount_percentage: e.target.value }
                                    })}
                                    placeholder="0"
                                />
                                <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                    Descuento adicional que se aplicará sobre el precio del plan seleccionado
                                </small>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Fecha de Inicio</label>
                                    <input
                                        type="date"
                                        value={credentialsData.pricing.start_date}
                                        onChange={(e) => {
                                            const newStartDate = e.target.value;
                                            setCredentialsData({ 
                                                ...credentialsData, 
                                                pricing: { ...credentialsData.pricing, start_date: newStartDate }
                                            });
                                            
                                            // Validar que la fecha de fin sea posterior
                                            if (credentialsData.pricing.end_date && newStartDate > credentialsData.pricing.end_date) {
                                                setTimeout(() => {
                                                    alert('La fecha de fin debe ser posterior a la fecha de inicio. Se ajustará automáticamente.');
                                                    setCredentialsData({ 
                                                        ...credentialsData, 
                                                        pricing: { 
                                                            ...credentialsData.pricing, 
                                                            start_date: newStartDate,
                                                            end_date: newStartDate
                                                        }
                                                    });
                                                }, 100);
                                            }
                                        }}
                                        max={credentialsData.pricing.end_date || undefined}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Fecha de Fin</label>
                                    <input
                                        type="date"
                                        value={credentialsData.pricing.end_date}
                                        onChange={(e) => {
                                            const newEndDate = e.target.value;
                                            if (credentialsData.pricing.start_date && newEndDate < credentialsData.pricing.start_date) {
                                                alert('La fecha de fin debe ser posterior a la fecha de inicio');
                                                return;
                                            }
                                            setCredentialsData({ 
                                                ...credentialsData, 
                                                pricing: { ...credentialsData.pricing, end_date: newEndDate }
                                            });
                                        }}
                                        min={credentialsData.pricing.start_date || undefined}
                                    />
                                </div>
                            </div>

                            {/* Indicador de estado de la promoción */}
                            {credentialsData.pricing.start_date && credentialsData.pricing.end_date && (() => {
                                const promotionStatus = getPromotionStatus(
                                    credentialsData.pricing.start_date, 
                                    credentialsData.pricing.end_date
                                );
                                if (promotionStatus) {
                                    return (
                                        <div className="form-group">
                                            <div style={{
                                                padding: '0.75rem 1rem',
                                                borderRadius: '8px',
                                                background: `${promotionStatus.color}15`,
                                                border: `1px solid ${promotionStatus.color}40`,
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem'
                                            }}>
                                                <div style={{
                                                    width: '10px',
                                                    height: '10px',
                                                    borderRadius: '50%',
                                                    background: promotionStatus.color
                                                }}></div>
                                                <span style={{ 
                                                    color: promotionStatus.color, 
                                                    fontWeight: 600,
                                                    fontSize: '0.9rem'
                                                }}>
                                                    Estado: {promotionStatus.label}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                }
                                return null;
                            })()}

                            <div className="form-group">
                                <label>Notas de la Promoción</label>
                                <textarea
                                    rows="3"
                                    value={credentialsData.pricing.notes}
                                    onChange={(e) => setCredentialsData({ 
                                        ...credentialsData, 
                                        pricing: { ...credentialsData.pricing, notes: e.target.value }
                                    })}
                                    placeholder="Detalles adicionales sobre la promoción, condiciones especiales, etc."
                                    style={{
                                        width: '100%',
                                        padding: '0.85rem',
                                        border: '1px solid var(--glass-border)',
                                        borderRadius: '10px',
                                        background: 'var(--white)',
                                        color: 'var(--text-color)',
                                        fontSize: '0.95rem',
                                        fontFamily: 'inherit',
                                        resize: 'vertical'
                                    }}
                                />
                                <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                    Información adicional sobre la promoción o configuración de precios
                                </small>
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn-cancel" onClick={() => setShowCredentialsModal(false)}>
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

            {showCreateModal && (
                <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Agregar Nueva Veterinaria</h2>
                            <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                                <i className="fi fi-ts-cross"></i>
                            </button>
                        </div>
                        <form onSubmit={handleCreateTenant} className="modal-form">
                            <div className="form-group">
                                <label>Nombre de la Veterinaria *</label>
                                <input
                                    type="text"
                                    required
                                    value={newTenant.name}
                                    onChange={(e) => setNewTenant({ ...newTenant, name: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Razón Social</label>
                                <input
                                    type="text"
                                    value={newTenant.business_name}
                                    onChange={(e) => setNewTenant({ ...newTenant, business_name: e.target.value })}
                                />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Email</label>
                                    <input
                                        type="email"
                                        value={newTenant.email}
                                        onChange={(e) => setNewTenant({ ...newTenant, email: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Teléfono</label>
                                    <input
                                        type="tel"
                                        value={newTenant.phone}
                                        onChange={(e) => setNewTenant({ ...newTenant, phone: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Provincia</label>
                                <select
                                    value={newTenant.province}
                                    onChange={(e) => setNewTenant({ ...newTenant, province: e.target.value })}
                                >
                                    <option value="">Seleccionar...</option>
                                    <option value="1">1. SAN JOSÉ</option>
                                    <option value="2">2. ALAJUELA</option>
                                    <option value="3">3. CARTAGO</option>
                                    <option value="4">4. HEREDIA</option>
                                    <option value="5">5. GUANACASTE</option>
                                    <option value="6">6. PUNTARENAS</option>
                                    <option value="7">7. LIMÓN</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Cédula Jurídica</label>
                                <input
                                    type="text"
                                    value={newTenant.tax_id}
                                    onChange={(e) => setNewTenant({ ...newTenant, tax_id: e.target.value })}
                                />
                            </div>

                            <div className="form-group-divider">
                                <h3>Credenciales de Acceso</h3>
                            </div>

                            <div className="form-group">
                                <label>Email de Login *</label>
                                <input
                                    type="email"
                                    required
                                    value={newTenant.login_email}
                                    onChange={(e) => setNewTenant({ ...newTenant, login_email: e.target.value })}
                                    placeholder="usuario@veterinaria.com"
                                />
                                <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                    Este email se usará para iniciar sesión en la aplicación
                                </small>
                            </div>

                            <div className="form-group">
                                <label>Contraseña *</label>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={newTenant.password}
                                        onChange={(e) => setNewTenant({ ...newTenant, password: e.target.value })}
                                        placeholder="Genera o ingresa una contraseña"
                                        style={{ flex: 1 }}
                                    />
                                    <button
                                        type="button"
                                        className="btn-generate-password"
                                        onClick={generatePassword}
                                        title="Generar contraseña automática"
                                    >
                                        <i className="fi fi-ts-key"></i>
                                        Generar
                                    </button>
                                </div>
                                {generatedPassword && (
                                    <div style={{ 
                                        marginTop: '0.5rem', 
                                        padding: '0.75rem', 
                                        background: 'rgba(44, 110, 145, 0.1)', 
                                        borderRadius: '8px',
                                        border: '1px solid var(--primary-color)'
                                    }}>
                                        <strong style={{ color: 'var(--primary-color)' }}>Contraseña generada:</strong>
                                        <div style={{ 
                                            fontFamily: 'monospace', 
                                            fontSize: '0.9rem', 
                                            marginTop: '0.25rem',
                                            wordBreak: 'break-all',
                                            color: 'var(--text-color)'
                                        }}>
                                            {generatedPassword}
                                        </div>
                                        <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.8rem', display: 'block', marginTop: '0.5rem' }}>
                                            ⚠️ Guarda esta contraseña de forma segura. No podrás verla nuevamente.
                                        </small>
                                    </div>
                                )}
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn-cancel" onClick={() => setShowCreateModal(false)}>
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-save">
                                    Crear Veterinaria
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MotherVetManagement;
