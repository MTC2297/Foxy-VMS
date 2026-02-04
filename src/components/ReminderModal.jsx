import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabaseClient';
import { useToast } from '../contexts/ToastContext';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import FoxySelect from './ui/FoxySelect';
import FoxyDatePicker from './ui/FoxyDatePicker';
import FoxyTimePicker from './ui/FoxyTimePicker';
import './ReminderModal.css';

// Valor por defecto: fecha de la cita y 2 horas antes de la cita como hora de envío
function defaultReminderDateTime(appointment) {
    const dateStr = typeof appointment?.date === 'string' ? appointment.date.split('T')[0].trim() : '';
    const timeStr = (appointment?.time || '10:00').toString().trim();
    const timePart = timeStr.length >= 5 ? timeStr.slice(0, 5) : '10:00';
    const [h = 10, min = 0] = timePart.split(':').map(Number);
    const hour = Number.isFinite(h) ? h : 10;
    const minVal = Number.isFinite(min) ? min : 0;
    const sendAt = new Date();
    if (dateStr.length >= 10) {
        const y = parseInt(dateStr.slice(0, 4), 10);
        const mo = parseInt(dateStr.slice(5, 7), 10) - 1;
        const d = parseInt(dateStr.slice(8, 10), 10);
        sendAt.setFullYear(y, mo, d);
    }
    sendAt.setHours(hour - 2, minVal, 0, 0);
    if (sendAt.getTime() < Date.now()) {
        sendAt.setHours(hour, minVal, 0, 0);
        sendAt.setMinutes(sendAt.getMinutes() - 120);
    }
    const date = sendAt.getFullYear() + '-' + String(sendAt.getMonth() + 1).padStart(2, '0') + '-' + String(sendAt.getDate()).padStart(2, '0');
    const time = String(sendAt.getHours()).padStart(2, '0') + ':' + String(sendAt.getMinutes()).padStart(2, '0');
    return { date, time };
}

const ReminderModal = ({ isOpen, onClose, appointment, onSuccess }) => {
    const { showSuccess, showError } = useToast();
    const defaults = useMemo(() => (appointment ? defaultReminderDateTime(appointment) : { date: '', time: '08:00' }), [appointment]);
    const [channel, setChannel] = useState('WhatsApp');
    const [reminderDate, setReminderDate] = useState(defaults.date);
    const [reminderTime, setReminderTime] = useState(defaults.time);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen && appointment) {
            const d = defaultReminderDateTime(appointment);
            setReminderDate(d.date);
            setReminderTime(d.time);
        }
    }, [isOpen, appointment]);

    if (!isOpen || !appointment) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!reminderDate || !reminderTime) {
            alert('Indica la fecha y la hora de envío del recordatorio.');
            return;
        }

        const [y, mo, d] = reminderDate.split('-').map(Number);
        const [h, min] = reminderTime.split(':').map(Number);
        const scheduledAt = new Date(y, (mo || 1) - 1, d || 1, h || 0, min || 0, 0, 0);

        if (Number.isNaN(scheduledAt.getTime())) {
            showError('Fecha u hora de envío no válida. Verifica los datos.');
            return;
        }

        setSaving(true);
        try {
            const { data, error } = await supabase
                .from('appointment_reminders')
                .insert([{
                    appointment_id: appointment.id,
                    channel: channel,
                    scheduled_at: scheduledAt.toISOString(),
                    status: 'Pendiente',
                    payload: {
                        pet_name: appointment.pet_name,
                        owner_name: appointment.owner_name,
                        appointment_date: appointment.date,
                        appointment_time: appointment.time,
                        type: appointment.type
                    }
                }])
                .select('id, appointment_id, channel, status, scheduled_at, created_at')
                .single();

            if (error) throw error;

            showSuccess('Recordatorio programado. Se enviará en la fecha y hora indicadas.');
            if (onSuccess) {
                onSuccess(data);
            }
            onClose();
        } catch (error) {
            showError('Error programando recordatorio: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        onClose();
    };

    const modalContent = (
        <div className="modal-overlay reminder-modal-overlay" onClick={handleCancel}>
            <div className="modal-content foxy-glass reminder-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2><i className="fi fi-ts-bell"></i> Enviar Recordatorio</h2>
                    <button className="close-btn" onClick={handleCancel}>&times;</button>
                </div>
                <form onSubmit={handleSubmit} className="reminder-form">
                    <div className="reminder-info">
                        <p><strong>Paciente:</strong> {appointment.pet_name}</p>
                        <p><strong>Dueño:</strong> {appointment.owner_name}</p>
                        <p><strong>Fecha cita:</strong> {formatDateDDMMYYYY(appointment.date)}</p>
                        <p><strong>Hora cita:</strong> {appointment.time}</p>
                        <p><strong>Tipo:</strong> {appointment.type}</p>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label><i className="fi fi-ts-message"></i> Canal de Envío</label>
                            <FoxySelect
                                value={channel}
                                onChange={(val) => setChannel(val)}
                                options={[
                                    { value: 'WhatsApp', label: 'WhatsApp' },
                                    { value: 'Email', label: 'Email' },
                                    { value: 'SMS', label: 'SMS' },
                                    { value: 'Push', label: 'Push' },
                                ]}
                            />
                        </div>
                        <div className="form-group">
                            <label><i className="fi fi-ts-calendar"></i> Fecha de Envío</label>
                            <FoxyDatePicker
                                value={reminderDate}
                                onChange={(val) => setReminderDate(val || '')}
                                label="Fecha de envío"
                            />
                        </div>
                        <div className="form-group">
                            <label><i className="fi fi-ts-clock"></i> Hora de Envío</label>
                            <FoxyTimePicker
                                value={reminderTime}
                                onChange={(val) => setReminderTime(val || '08:00')}
                                start="00:00"
                                end="23:45"
                                stepMinutes={15}
                            />
                        </div>
                    </div>
                    <div className="reminder-note">
                        <p><i className="fi fi-ts-info"></i> Se enviará el {reminderDate ? formatDateDDMMYYYY(reminderDate) : '—'} a las {reminderTime || '—'}.</p>
                        <p><strong>Nota:</strong> El recordatorio quedará en estado <strong>Pendiente</strong> hasta que se configure la integración automática (Edge Function / WhatsApp/Email).</p>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn-cancel" onClick={handleCancel}>
                            Omitir
                        </button>
                        <button type="submit" className="btn-save" disabled={saving}>
                            {saving ? 'Enviando...' : 'Enviar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};

export default ReminderModal;
