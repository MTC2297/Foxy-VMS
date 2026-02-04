import React, { useState, useEffect } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery } from '../lib/supabaseClient';
import { logger } from '../lib/logger';
import './WelcomeScreen.css';

const WelcomeScreen = ({ onStart }) => {
    const { currentTenant, tenantId } = useTenant();
    const [stats, setStats] = useState({
        patients: 0,
        appointments: 0,
        staff: 0,
        inventory: 0
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (tenantId) {
            loadStats();
        }
    }, [tenantId]);

    const loadStats = async () => {
        if (!tenantId) {
            setLoading(false);
            return;
        }

        try {
            const [patientsRes, appointmentsRes, staffRes, inventoryRes] = await Promise.all([
                getTenantQuery('patients', tenantId).select('*', { count: 'exact', head: true }),
                getTenantQuery('appointments', tenantId).select('*', { count: 'exact', head: true }),
                getTenantQuery('staff', tenantId).select('*', { count: 'exact', head: true }),
                getTenantQuery('inventory', tenantId).select('*', { count: 'exact', head: true })
            ]);

            setStats({
                patients: patientsRes.count || 0,
                appointments: appointmentsRes.count || 0,
                staff: staffRes.count || 0,
                inventory: inventoryRes.count || 0
            });
        } catch (error) {
            logger.error('Error cargando estadísticas:', error);
        } finally {
            setLoading(false);
        }
    };

    const isEmpty = stats.patients === 0 && stats.appointments === 0 && stats.staff === 0 && stats.inventory === 0;

    const quickActions = [
        {
            icon: 'fi-ts-user-md',
            label: 'Agregar Staff',
            description: 'Registra tu equipo médico',
            action: () => onStart('staff')
        },
        {
            icon: 'fi-ts-paw',
            label: 'Registrar Paciente',
            description: 'Agrega tu primer paciente',
            action: () => onStart('patients')
        },
        {
            icon: 'fi-ts-boxes',
            label: 'Configurar Inventario',
            description: 'Agrega productos y medicamentos',
            action: () => onStart('inventory')
        },
        {
            icon: 'fi-ts-clipboard-list',
            label: 'Crear Servicios',
            description: 'Define tus servicios veterinarios',
            action: () => onStart('services')
        },
        {
            icon: 'fi-ts-calendar-plus',
            label: 'Agendar Primera Cita',
            description: 'Comienza a gestionar citas',
            action: () => onStart('appointments')
        }
    ];

    return (
        <div className="welcome-screen">
            <div className="welcome-header">
                <div className="welcome-logo">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="88"
                        height="88"
                        viewBox="0 0 24 24"
                        fill="white"
                    >
                        <path d="M12 10c-1.32 0 -1.983 .421 -2.931 1.924l-.244 .398l-.395 .688a50.89 50.89 0 0 0 -.141 .254c-.24 .434 -.571 .753 -1.139 1.142l-.55 .365c-.94 .627 -1.432 1.118 -1.707 1.955c-.124 .338 -.196 .853 -.193 1.28c0 1.687 1.198 2.994 2.8 2.994l.242 -.006c.119 -.006 .234 -.017 .354 -.034l.248 -.043l.132 -.028l.291 -.073l.162 -.045l.57 -.17l.763 -.243l.455 -.136c.53 -.15 .94 -.222 1.283 -.222c.344 0 .753 .073 1.283 .222l.455 .136l.764 .242l.569 .171l.312 .084c.097 .024 .187 .045 .273 .062l.248 .043c.12 .017 .235 .028 .354 .034l.242 .006c1.602 0 2.8 -1.307 2.8 -3c0 -.427 -.073 -.939 -.207 -1.306c-.236 -.724 -.677 -1.223 -1.48 -1.83l-.257 -.19l-.528 -.38c-.642 -.47 -1.003 -.826 -1.253 -1.278l-.27 -.485l-.252 -.432c-1.011 -1.696 -1.618 -2.099 -3.053 -2.099z" />
                        <path d="M19.78 7h-.03c-1.219 .02 -2.35 1.066 -2.908 2.504c-.69 1.775 -.348 3.72 1.075 4.333c.256 .109 .527 .163 .801 .163c1.231 0 2.38 -1.053 2.943 -2.504c.686 -1.774 .34 -3.72 -1.076 -4.332a2.05 2.05 0 0 0 -.804 -.164z" />
                        <path d="M9.025 3c-.112 0 -.185 .002 -.27 .015l-.093 .016c-1.532 .206 -2.397 1.989 -2.108 3.855c.272 1.725 1.462 3.114 2.92 3.114l.187 -.005a1.26 1.26 0 0 0 .084 -.01l.092 -.016c1.533 -.206 2.397 -1.989 2.108 -3.855c-.27 -1.727 -1.46 -3.114 -2.92 -3.114z" />
                        <path d="M14.972 3c-1.459 0 -2.647 1.388 -2.916 3.113c-.29 1.867 .574 3.65 2.174 3.867c.103 .013 .2 .02 .296 .02c1.39 0 2.543 -1.265 2.877 -2.883l.041 -.23c.29 -1.867 -.574 -3.65 -2.174 -3.867a2.154 2.154 0 0 0 -.298 -.02z" />
                        <path d="M4.217 7c-.274 0 -.544 .054 -.797 .161c-1.426 .615 -1.767 2.562 -1.078 4.335c.563 1.451 1.71 2.504 2.941 2.504c.274 0 .544 -.054 .797 -.161c1.426 -.615 1.767 -2.562 1.078 -4.335c-.563 -1.451 -1.71 -2.504 -2.941 -2.504z" />
                    </svg>
                </div>
                <h1>Bienvenid@s a Foxy VMS</h1>
            </div>

            {isEmpty ? (
                <div className="welcome-empty-state">
                    <div className="empty-state-icon">
                        <p className="welcome-subtitle">
                            {currentTenant?.name || 'Tu Veterinaria'}
                        </p>
                    </div>
                    <h2>Tu Canvas en Blanco</h2>
                    <p className="empty-state-description">
                        Tu veterinaria está lista para comenzar. Empieza configurando los elementos básicos:
                    </p>

                    <div className="quick-actions-grid">
                        {quickActions.map((action, index) => (
                            <button
                                key={index}
                                className="quick-action-card"
                                onClick={action.action}
                            >
                                <div className="quick-action-icon">
                                    {action.icon === 'fi-ts-paw' ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                            <path d="m19.705,19.228c.282.491.387,1.071.297,1.634l-.167,1.035c-.196,1.218-1.234,2.103-2.468,2.103h-4.867c-.276,0-.5-.224-.5-.5s.224-.5.5-.5h4.867c.741,0,1.363-.531,1.481-1.262l.167-1.035c.054-.337-.008-.685-.177-.978-.876-1.526-.922-1.893-.939-2.031-.16-1.263-.806-2.117-2.033-2.685-.461-.233-1.659-.837-2.45-.974-.24-.041-.416-.249-.416-.493v-2.304c0-.106-.063-.167-.101-.194-.037-.026-.112-.066-.213-.032-1.008.347-1.686,1.298-1.686,2.365v.965c0,.171-.088.331-.232.422-2.584,1.636-5.575,4.11-5.768,8.756-.011.269-.232.479-.499.479-.007,0-.014,0-.021,0-.276-.011-.49-.244-.479-.521.208-5.012,3.457-7.763,6-9.41v-.691c0-1.494.949-2.825,2.361-3.311.375-.13.794-.068,1.119.164.326.232.52.609.52,1.008v1.903c.819.218,1.854.742,2.286.96,1.548.717,2.4,1.852,2.604,3.467.001.013.049.324.814,1.658Zm-3.705-1.228c0-.552-.448-1-1-1s-1,.448-1,1,.448,1,1,1,1-.448,1-1Zm5.772-12c-.978,0-1.897-.431-2.523-1.182l-.229-.276c-.817-.98-2.017-1.542-3.292-1.542h-.727v-1.761c0-.399-.194-.775-.52-1.008-.325-.232-.745-.293-1.119-.164-1.412.486-2.361,1.816-2.361,3.311v1.514l-2.404,3.273c-.844,1.149-2.2,1.835-3.626,1.835H.5c-.276,0-.5.224-.5.5s.224.5.5.5h4.469c1.743,0,3.4-.839,4.432-2.244l2.501-3.405c.063-.085.097-.189.097-.296v-1.678c0-1.067.678-2.018,1.686-2.365.099-.033.176.006.213.032.038.027.101.088.101.194v2.261c0,.276.224.5.5.5h1.227c.978,0,1.898.431,2.524,1.182l.229.276c.817.979,2.017,1.542,3.292,1.542.677,0,1.228.551,1.228,1.228v1.272c0,1.93-1.57,3.5-3.5,3.5-.276,0-.5.224-.5.5s.224.5.5.5c2.481,0,4.5-2.019,4.5-4.5v-1.272c0-1.228-1-2.228-2.228-2.228Zm-4.772,2c.552,0,1-.448,1-1s-.448-1-1-1-1,.448-1,1,.448,1,1,1Z"/>
                                        </svg>
                                    ) : (
                                        <i className={`fi ${action.icon}`}></i>
                                    )}
                                </div>
                                <h3>{action.label}</h3>
                                <p>{action.description}</p>
                            </button>
                        ))}
                    </div>

                    <div className="welcome-help">
                        <h3><i className="fi fi-ts-question-circle"></i> ¿Necesitas Ayuda?</h3>
                        <p>
                            Revisa nuestra guía de inicio rápido o contacta a soporte para asistencia personalizada.
                        </p>
                        <div className="help-actions">
                            <button className="help-btn">
                                <i className="fi fi-ts-book"></i> Ver Guía
                            </button>
                            <button className="help-btn">
                                <i className="fi fi-ts-headset"></i> Contactar Soporte
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="welcome-dashboard">
                    <div className="welcome-stats">
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: 'rgba(44, 110, 145, 0.1)' }}>
                                <i className="fi fi-ts-paw"></i>
                            </div>
                            <div className="stat-info">
                                <div className="stat-value">{stats.patients}</div>
                                <div className="stat-label">Pacientes</div>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: 'rgba(255, 111, 0, 0.1)' }}>
                                <i className="fi fi-ts-calendar-clock"></i>
                            </div>
                            <div className="stat-info">
                                <div className="stat-value">{stats.appointments}</div>
                                <div className="stat-label">Citas</div>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)' }}>
                                <i className="fi fi-ts-user-md"></i>
                            </div>
                            <div className="stat-info">
                                <div className="stat-value">{stats.staff}</div>
                                <div className="stat-label">Staff</div>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: 'rgba(139, 92, 246, 0.1)' }}>
                                <i className="fi fi-ts-boxes"></i>
                            </div>
                            <div className="stat-info">
                                <div className="stat-value">{stats.inventory}</div>
                                <div className="stat-label">Productos</div>
                            </div>
                        </div>
                    </div>

                    <div className="welcome-actions">
                        <button className="welcome-primary-btn" onClick={() => onStart('overview')}>
                            <i className="fi fi-ts-house-chimney"></i> Ir al Dashboard
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WelcomeScreen;
