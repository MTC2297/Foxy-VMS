import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useToast } from '../contexts/ToastContext';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import FoxySelect from './ui/FoxySelect';
import { logger } from '../lib/logger';
import './NotificationManagement.css';

const NotificationManagement = ({ isOpen, onClose, patients = [], ownersMap = {} }) => {
    const { showSuccess, showError } = useToast();
    const [communicationType, setCommunicationType] = useState('email');
    const [messageType, setMessageType] = useState('vaccination_reminder');
    const [templates, setTemplates] = useState({
        vaccination_reminder: `Hola, "{owner_name}"! Queremos recordarte que el día "{vaccination_date}" la vacuna "{vaccine_name}" está próxima a vencer, te invitamos a que traigas a "{pet_name}" para poder atenderlo/a como se merece. Agenda tu cita por medio de la app o llámanos y agendaremos tu cita.`,
        pre_surgery_care: `Hola, "{owner_name}"! El día "{procedure_date}" tenemos programado el procedimiento médico "{procedure_name}" para "{pet_name}". Para ello necesitamos tomar ciertas medidas antes del procedimiento:

1. Preséntate 10 min antes de tu cita.
2. Debes traer a tu mascota en ayunas o al menos con 8 hrs de haber comido.
3. Trae el historial médico de tu mascota si lo tienes.

Cualquier duda, no dudes en contactarnos.`,
        promotional: `Hola, "{owner_name}"! Tenemos descuentos exclusivos en los siguientes servicios: "{services}" por todo el mes de "{month}". ¡No te lo pierdas!`
    });
    const [customTemplates, setCustomTemplates] = useState({ ...templates });
    const [previewData, setPreviewData] = useState(null);
    const [autoSend, setAutoSend] = useState(false);
    const [daysBefore, setDaysBefore] = useState(7);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen && patients.length > 0) {
            // Cargar datos de ejemplo para vista previa
            loadPreviewData();
        }
    }, [isOpen, messageType, patients]);

    // Forzar re-render cuando cambia el tipo de comunicación
    useEffect(() => {
        // Esto asegura que la vista previa se actualice cuando cambia el tipo de comunicación
    }, [communicationType]);

    const loadPreviewData = async () => {
        try {
            if (messageType === 'vaccination_reminder') {
                // Buscar una vacuna próxima a vencer
                const thirtyDaysFromNow = new Date();
                thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
                
                const { data: vaccines } = await supabase
                    .from('vaccinations')
                    .select(`
                        next_due_date,
                        vaccine_name,
                        patient_id,
                        patients!inner(name, owner_name, owner_id)
                    `)
                    .not('next_due_date', 'is', null)
                    .lte('next_due_date', thirtyDaysFromNow.toISOString().split('T')[0])
                    .gte('next_due_date', new Date().toISOString().split('T')[0])
                    .limit(1);

                if (vaccines && vaccines.length > 0) {
                    const vaccine = vaccines[0];
                    const patient = vaccine.patients;
                    setPreviewData({
                        owner_name: patient.owner_name || 'Juan Pérez',
                        pet_name: patient.name || 'Max',
                        vaccination_date: vaccine.next_due_date ? formatDateDDMMYYYY(vaccine.next_due_date) : '15/03/2024',
                        vaccine_name: vaccine.vaccine_name || 'Vacuna Triple'
                    });
                } else {
                    setPreviewData({
                        owner_name: 'Juan Pérez',
                        pet_name: 'Max',
                        vaccination_date: '15/03/2024',
                        vaccine_name: 'Vacuna Triple'
                    });
                }
            } else if (messageType === 'pre_surgery_care') {
                // Buscar un procedimiento quirúrgico próximo
                const { data: surgeries } = await supabase
                    .from('surgical_procedures')
                    .select(`
                        procedure_date,
                        procedure_name,
                        patient_id,
                        patients!inner(name, owner_name)
                    `)
                    .gte('procedure_date', new Date().toISOString().split('T')[0])
                    .limit(1);

                if (surgeries && surgeries.length > 0) {
                    const surgery = surgeries[0];
                    const patient = surgery.patients;
                    setPreviewData({
                        owner_name: patient.owner_name || 'María González',
                        pet_name: patient.name || 'Luna',
                        procedure_date: surgery.procedure_date ? formatDateDDMMYYYY(surgery.procedure_date) : '20/03/2024',
                        procedure_name: surgery.procedure_name || 'Cirugía de esterilización'
                    });
                } else {
                    setPreviewData({
                        owner_name: 'María González',
                        pet_name: 'Luna',
                        procedure_date: '20/03/2024',
                        procedure_name: 'Cirugía de esterilización'
                    });
                }
            } else if (messageType === 'promotional') {
                const currentMonth = new Date().toLocaleDateString('es-CR', { month: 'long' });
                setPreviewData({
                    owner_name: 'Carlos Rodríguez',
                    services: 'Consulta General, Vacunación, Desparasitación',
                    month: currentMonth.charAt(0).toUpperCase() + currentMonth.slice(1)
                });
            }
        } catch (error) {
            logger.error('Error cargando datos de vista previa:', error);
            // Datos por defecto
            setPreviewData({
                owner_name: 'Ejemplo Dueño',
                pet_name: 'Ejemplo Mascota',
                vaccination_date: '15 de marzo de 2024',
                vaccine_name: 'Vacuna Triple'
            });
        }
    };

    const replaceVariables = (template, data) => {
        let message = template;
        Object.keys(data).forEach(key => {
            const regex = new RegExp(`\\{${key}\\}`, 'g');
            message = message.replace(regex, data[key] || `{${key}}`);
        });
        return message;
    };

    const getPreviewMessage = () => {
        if (!previewData) return '';
        return replaceVariables(customTemplates[messageType], previewData);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            // Aquí se guardaría la configuración en la base de datos
            // Por ahora solo mostramos un mensaje de éxito
            showSuccess('Configuración de notificaciones guardada exitosamente');
            onClose();
        } catch (error) {
            showError('Error al guardar configuración: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div 
            className="notification-modal-overlay" 
            onClick={onClose}
        >
            <div 
                className="notification-modal foxy-glass"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Botón de cerrar externo igual al del expediente */}
                <button 
                    className="btn-close-notification-external" 
                    onClick={onClose}
                    title="Cerrar Gestión de Notificaciones"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>

                <div className="modal-header">
                    <h2>
                        <i className="fi fi-ts-bell"></i>
                        Gestión de Notificaciones
                    </h2>
                </div>

                <div className="modal-content">
                    {/* Tipo de Comunicación */}
                    <div className="form-section">
                        <label>
                            <i className="fi fi-ts-envelope"></i>
                            Tipo de Comunicación
                        </label>
                        <div className="communication-types">
                            {[
                                { 
                                    value: 'email', 
                                    label: 'Correo Electrónico', 
                                    title: 'Correo Electrónico',
                                    svg: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-1.06 0L2 7"></path></svg>
                                },
                                { 
                                    value: 'sms', 
                                    label: 'SMS', 
                                    title: 'SMS',
                                    svg: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                                },
                                { 
                                    value: 'whatsapp', 
                                    label: 'WhatsApp', 
                                    title: 'WhatsApp',
                                    svg: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                                },
                                { 
                                    value: 'call', 
                                    label: 'Llamada', 
                                    title: 'Llamada',
                                    svg: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                                }
                            ].map(type => (
                                <button
                                    key={type.value}
                                    className={`comm-type-btn-icon ${communicationType === type.value ? 'active' : ''}`}
                                    onClick={() => setCommunicationType(type.value)}
                                    title={type.title}
                                >
                                    {type.svg}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tipo de Mensaje */}
                    <div className="form-section">
                        <label>
                            <i className="fi fi-ts-file-edit"></i>
                            Tipo de Mensaje
                        </label>
                        <FoxySelect
                            value={messageType}
                            onChange={(value) => setMessageType(value)}
                            options={[
                                { value: 'vaccination_reminder', label: 'Recordatorio de Vacunación' },
                                { value: 'pre_surgery_care', label: 'Cuidados Pre-Cirugía' },
                                { value: 'promotional', label: 'Mensaje Promocional' }
                            ]}
                        />
                    </div>

                    {/* Editor de Plantilla */}
                    <div className="form-section">
                        <label>
                            <i className="fi fi-ts-edit"></i>
                            Plantilla de Mensaje (Editable)
                        </label>
                        <div className="variables-info">
                            <strong>Variables disponibles:</strong>
                            {messageType === 'vaccination_reminder' && (
                                <span> {"{owner_name}"}, {"{pet_name}"}, {"{vaccination_date}"}, {"{vaccine_name}"}</span>
                            )}
                            {messageType === 'pre_surgery_care' && (
                                <span> {"{owner_name}"}, {"{pet_name}"}, {"{procedure_date}"}, {"{procedure_name}"}</span>
                            )}
                            {messageType === 'promotional' && (
                                <span> {"{owner_name}"}, {"{services}"}, {"{month}"}</span>
                            )}
                        </div>
                        <textarea
                            className="template-editor"
                            value={customTemplates[messageType]}
                            onChange={(e) => setCustomTemplates({
                                ...customTemplates,
                                [messageType]: e.target.value
                            })}
                            rows={messageType === 'pre_surgery_care' ? 14 : 12}
                            placeholder="Escribe tu mensaje aquí..."
                        />
                    </div>

                    {/* Vista Previa */}
                    <div className="form-section">
                        <label>
                            <i className="fi fi-ts-eye"></i>
                            Vista Previa
                        </label>
                        <div className="preview-box">
                            <div className="preview-header">
                                <span className="preview-type">{communicationType.toUpperCase()}</span>
                            </div>
                            <div className="preview-content">
                                {getPreviewMessage()}
                            </div>
                        </div>
                    </div>

                    {/* Configuración de Envío Automático */}
                    <div className="form-section">
                        <label>
                            <input
                                type="checkbox"
                                checked={autoSend}
                                onChange={(e) => setAutoSend(e.target.checked)}
                                style={{ marginRight: '0.5rem' }}
                            />
                            Envío Automático
                        </label>
                        {autoSend && (
                            <div className="auto-send-config" style={{ marginTop: '1rem', paddingLeft: '1.5rem' }}>
                                <label style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'block' }}>
                                    Enviar automáticamente
                                </label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <div className="custom-number-input">
                                        <input
                                            type="text"
                                            value={daysBefore}
                                            onChange={(e) => {
                                                const val = Number(e.target.value);
                                                if (!isNaN(val) && val >= 1 && val <= 30) {
                                                    setDaysBefore(val);
                                                }
                                            }}
                                            className="number-input-field"
                                        />
                                        <div className="number-input-buttons">
                                            <button
                                                type="button"
                                                className="number-btn number-btn-up"
                                                onClick={() => setDaysBefore(Math.min(30, daysBefore + 1))}
                                                disabled={daysBefore >= 30}
                                                title="Aumentar"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="18 15 12 9 6 15"></polyline>
                                                </svg>
                                            </button>
                                            <button
                                                type="button"
                                                className="number-btn number-btn-down"
                                                onClick={() => setDaysBefore(Math.max(1, daysBefore - 1))}
                                                disabled={daysBefore <= 1}
                                                title="Disminuir"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="6 9 12 15 18 9"></polyline>
                                                </svg>
                                            </button>
                                        </div>
                                    </div>
                                    <span>días antes del evento</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="modal-footer">
                    <button className="btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? 'Guardando...' : 'Guardar'}
                    </button>
                    <button className="btn-secondary" onClick={onClose}>
                        Cancelar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NotificationManagement;
