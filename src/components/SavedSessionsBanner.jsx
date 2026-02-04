import React, { useState, useEffect } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery } from '../lib/supabaseClient';
import { logger } from '../lib/logger';
import './SavedSessionsBanner.css';

const SavedSessionsBanner = ({ onContinueSession, patientId = null, formType = null, isFormOpen = false }) => {
    const { tenantId } = useTenant();
    const [savedSessions, setSavedSessions] = useState([]);
    const [patientsMap, setPatientsMap] = useState({});

    useEffect(() => {
        // Ejecutar inmediatamente al cambiar de módulo o paciente
        checkSavedSessions();
        // Verificar cada 5 segundos si hay nuevas sesiones guardadas (más frecuente para mejor UX)
        const interval = setInterval(checkSavedSessions, 5000);
        return () => clearInterval(interval);
    }, [patientId, formType]);

    // También ejecutar cuando se monta el componente
    useEffect(() => {
        checkSavedSessions();
    }, []);

    // También escuchar eventos de guardado para actualizar inmediatamente
    useEffect(() => {
        const handleFormSaved = () => {
            logger.debug('Evento de formulario guardado recibido');
            checkSavedSessions();
        };
        
        window.addEventListener('foxy:form-saved', handleFormSaved);
        // También escuchar cuando cambia el focus de la ventana o cuando cambias de pestaña
        window.addEventListener('focus', checkSavedSessions);
        // Verificar inmediatamente cuando se monta
        checkSavedSessions();
        
        return () => {
            window.removeEventListener('foxy:form-saved', handleFormSaved);
            window.removeEventListener('focus', checkSavedSessions);
        };
    }, [patientId, formType]);

    const checkSavedSessions = async () => {
        try {
            logger.debug('Verificando sesiones guardadas...', { patientId, formType });
            const sessions = [];
            const formKeys = ['soap', 'vaccine', 'deworming', 'test', 'surgery', 'consent', 'medical-history'];
            
            // Buscar todas las claves de localStorage que corresponden a formularios guardados
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('foxy_form_')) {
                    try {
                        const saved = JSON.parse(localStorage.getItem(key));
                        // Verificar que no tenga más de 7 días de antigüedad
                        const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 días
                        if (Date.now() - saved.timestamp < maxAge) {
                            // Parsear la clave: foxy_form_soap_UUID o foxy_form_vaccine_UUID
                            // El formato es: foxy_form_{formType}_{patientId}
                            const keyWithoutPrefix = key.replace('foxy_form_', '');
                            const firstUnderscoreIndex = keyWithoutPrefix.indexOf('_');
                            
                            if (firstUnderscoreIndex === -1) continue;
                            
                            const sessionFormType = keyWithoutPrefix.substring(0, firstUnderscoreIndex);
                            const sessionPatientId = keyWithoutPrefix.substring(firstUnderscoreIndex + 1);
                            
                            // Si se especificó un patientId, filtrar solo sesiones de ese paciente
                            if (patientId && sessionPatientId !== patientId) {
                                continue;
                            }
                            
                            // Si se especificó un formType, filtrar solo sesiones de ese tipo
                            if (formType && sessionFormType !== formType) {
                                continue;
                            }
                            
                            if (formKeys.includes(sessionFormType)) {
                                const formLabels = {
                                    soap: 'Evaluación SOAP',
                                    vaccine: 'Vacuna',
                                    deworming: 'Desparasitación',
                                    test: 'Examen Complementario',
                                    surgery: 'Procedimiento Quirúrgico',
                                    consent: 'Consentimiento Informado',
                                    'medical-history': 'Antecedente Médico'
                                };
                                
                                sessions.push({
                                    key,
                                    formType: sessionFormType,
                                    patientId: sessionPatientId,
                                    formLabel: formLabels[sessionFormType] || sessionFormType,
                                    timestamp: saved.timestamp,
                                    data: saved.data
                                });
                            }
                        } else {
                            // Eliminar sesiones expiradas
                            localStorage.removeItem(key);
                        }
                    } catch (e) {
                        // Ignorar claves que no son JSON válido
                    }
                }
            }

            // Obtener información de pacientes para las sesiones encontradas (solo tenant actual)
            if (sessions.length > 0 && tenantId) {
                const patientIds = [...new Set(sessions.map(s => s.patientId))];
                const { data: patientsData } = await getTenantQuery('patients', tenantId)
                    .select('id, name')
                    .in('id', patientIds);

                const map = {};
                (patientsData || []).forEach(p => {
                    map[p.id] = p.name;
                });
                setPatientsMap(map);
            } else {
                setPatientsMap({});
            }

            logger.debug('Sesiones encontradas:', sessions.length, sessions);
            logger.debug('Filtros aplicados:', { patientId, formType, sessionsCount: sessions.length });
            setSavedSessions(sessions);
        } catch (error) {
            logger.error('❌ Error verificando sesiones guardadas:', error);
        }
    };

    const formatTimeAgo = (timestamp) => {
        const now = Date.now();
        const diff = now - timestamp;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'hace menos de un minuto';
        if (minutes < 60) return `hace ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
        if (hours < 24) return `hace ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
        return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
    };

    const handleContinue = (session) => {
        if (onContinueSession) {
            // Pasar solo los datos del formulario, no el objeto session completo
            onContinueSession(session.data || session);
        }
    };

    const handleDismiss = (sessionKey) => {
        localStorage.removeItem(sessionKey);
        checkSavedSessions();
    };

    // No mostrar el banner si el formulario está abierto o no hay sesiones guardadas
    if (isFormOpen || savedSessions.length === 0) {
        return null;
    }

    // Mapeo de tipos de formulario a textos más descriptivos
    const formTypeLabels = {
        soap: 'Evaluación SOAP',
        vaccine: 'Vacunación',
        deworming: 'Desparasitación',
        test: 'Examen Complementario',
        surgery: 'Procedimiento Quirúrgico',
        consent: 'Consentimiento Informado',
        'medical-history': 'Antecedente Médico'
    };

    return (
        <>
            {savedSessions.map((session) => (
                <div key={session.key} className="saved-session-banner-compact">
                    <div className="saved-session-banner-content">
                        <div className="saved-session-icon-compact">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                                <polyline points="17 21 17 13 7 13 7 21"></polyline>
                                <polyline points="7 3 7 8 15 8"></polyline>
                            </svg>
                        </div>
                        <span className="saved-session-text">
                            Formulario de: <strong>{formTypeLabels[session.formType] || session.formLabel}</strong> en proceso
                        </span>
                        <div className="saved-session-buttons">
                            <button 
                                className="btn-continue-compact"
                                onClick={() => handleContinue(session)}
                            >
                                Continuar
                            </button>
                            <button 
                                className="btn-dismiss-compact"
                                onClick={() => handleDismiss(session.key)}
                                title="Eliminar sesión"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            ))}
        </>
    );
};

export default SavedSessionsBanner;
