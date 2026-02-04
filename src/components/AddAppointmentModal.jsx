import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { getTenantQuery, insertWithTenant, updateWithTenant } from '../lib/supabaseClient';
import FoxySelect from './ui/FoxySelect';
import FoxyDatePicker from './ui/FoxyDatePicker';
import FoxyTimePicker from './ui/FoxyTimePicker';
import FoxyCombobox from './ui/FoxyCombobox';
import { logger } from '../lib/logger';
import './AddAppointmentModal.css';

const AddAppointmentModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { tenantId } = useTenant();
    const { showError } = useToast();
    const defaultData = {
        pet_name: '',
        owner_name: '',
        date: '',
        time: '',
        type: 'Consulta General',
        status: 'Pendiente'
    };

    const [formData, setFormData] = useState(defaultData);
    const [patients, setPatients] = useState([]);
    const [saving, setSaving] = useState(false);
    const [bookedTimes, setBookedTimes] = useState([]);

    const isEdit = !!(initialData && initialData.id);

    const fetchPatients = useCallback(async () => {
        if (!tenantId) return;
        const { data } = await getTenantQuery('patients', tenantId).select('name, owner_name');
        setPatients(data || []);
    }, [tenantId]);

    const fetchBookedTimes = useCallback(async (dateStr) => {
        if (!tenantId) return;
        try {
            const q = getTenantQuery('appointments', tenantId)
                .select('id, time, status')
                .eq('date', dateStr)
                .neq('status', 'Cancelada');

            // Si estamos editando, no bloquear el mismo slot del registro actual
            const { data, error } = isEdit && initialData?.id
                ? await q.neq('id', initialData.id)
                : await q;

            if (error) throw error;
            const times = (data || [])
                .map(r => String(r.time || '').slice(0, 5))
                .filter(Boolean);
            setBookedTimes(times);
        } catch (error) {
            // Si no se puede consultar, no bloqueamos la UI
            logger.warn('No se pudieron cargar horas ocupadas:', error.message);
            setBookedTimes([]);
        }
    }, [tenantId, isEdit, initialData?.id]);

    useEffect(() => {
        if (isOpen) {
            fetchPatients();
            if (initialData) {
                setFormData({ ...defaultData, ...initialData });
            } else {
                setFormData(defaultData);
            }
        }
    }, [isOpen, initialData, fetchPatients]);

    useEffect(() => {
        if (!isOpen) return;
        if (!formData.date) return;
        fetchBookedTimes(formData.date);
    }, [isOpen, formData.date, fetchBookedTimes]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            // Validación anti-doble-reserva
            if (formData.date && formData.time) {
                const q = getTenantQuery('appointments', tenantId)
                    .select('id')
                    .eq('date', formData.date)
                    .eq('time', formData.time)
                    .neq('status', 'Cancelada')
                    .limit(1);

                const { data: conflict, error: conflictErr } = isEdit && initialData?.id
                    ? await q.neq('id', initialData.id)
                    : await q;

                if (conflictErr) throw conflictErr;
                if ((conflict || []).length > 0) {
                    showError('Ya existe una cita agendada en esa fecha y hora. Selecciona otra hora.');
                    setSaving(false);
                    return;
                }
            }

            let createdAppointment = null;
            if (isEdit) {
                const { error } = await updateWithTenant('appointments', initialData.id, formData, tenantId);
                if (error) throw error;
            } else {
                const result = await insertWithTenant('appointments', formData, tenantId);
                if (result.error) throw result.error;
                createdAppointment = result.data;
            }

            onSuccess(createdAppointment);
            onClose();
            setFormData(defaultData);
        } catch (error) {
            showError('Error: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    const patientOptions = patients.map((p) => ({
        value: p.name,
        label: p.name,
        sublabel: p.owner_name ? `Dueño: ${p.owner_name}` : undefined,
        meta: p
    }));

    const typeOptions = [
        { value: 'Consulta General', label: 'Consulta General' },
        { value: 'Vacunación', label: 'Vacunación' },
        { value: 'Cirugía', label: 'Cirugía' },
        { value: 'Desparasitación', label: 'Desparasitación' },
        { value: 'Urgencia', label: 'Urgencia' },
    ];

    const modalContent = (
        <div className="modal-overlay appointment-modal-overlay">
            <div className="modal-content foxy-glass appointment-modal-content">
                <div className="modal-header">
                    <h2>{isEdit ? <><i className='fi fi-ts-pencil-field'></i> Editar Cita</> : <><i className='fi fi-ts-calendar-plus'></i> Agendar Nueva Cita</>}</h2>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>
                <form onSubmit={handleSubmit} className="appointment-form">
                    <div className="form-group">
                        <label><i className="fi fi-ts-paw"></i> Paciente (Mascota)</label>
                        <FoxyCombobox
                            value={formData.pet_name}
                            onChange={(val) => {
                                const selected = patients.find(p => p.name === val);
                                setFormData((prev) =>
                                    selected
                                        ? { ...prev, pet_name: selected.name, owner_name: selected.owner_name }
                                        : { ...prev, pet_name: val, owner_name: '' }
                                );
                            }}
                            options={patientOptions}
                            placeholder="Busca o escribe el nombre..."
                        />
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label><i className="fi fi-ts-calendar"></i> Fecha</label>
                            <FoxyDatePicker
                                value={formData.date}
                                onChange={(val) => setFormData((prev) => ({ ...prev, date: val }))}
                                label="Seleccionar fecha..."
                            />
                        </div>
                        <div className="form-group">
                            <label><i className="fi fi-ts-clock"></i> Hora</label>
                            <FoxyTimePicker
                                value={formData.time}
                                onChange={(val) => setFormData((prev) => ({ ...prev, time: val }))}
                                start="07:00"
                                end="20:00"
                                stepMinutes={15}
                                disabledTimes={bookedTimes}
                                disabledHint="Esta hora no está disponible"
                            />
                            {bookedTimes.includes(String(formData.time || '').slice(0, 5)) && (
                                <div style={{ marginTop: '0.4rem', color: '#ff4444', fontWeight: 700, fontSize: '0.85rem' }}>
                                    Esa hora ya está ocupada.
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="form-group">
                        <label><i className="fi fi-ts-memo-circle-check"></i> Motivo / Tipo</label>
                        <FoxySelect
                            value={formData.type}
                            onChange={(val) => setFormData((prev) => ({ ...prev, type: val }))}
                            options={typeOptions}
                        />
                    </div>
                    <div className="modal-footer">
                        <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
                        <button type="submit" className="btn-save" disabled={saving}>
                            {saving ? (isEdit ? 'Guardando...' : 'Agendando...') : (isEdit ? 'Guardar Cambios' : 'Confirmar Cita')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    // Renderizar el modal fuera del contenedor usando Portal
    return createPortal(modalContent, document.body);
};

export default AddAppointmentModal;
