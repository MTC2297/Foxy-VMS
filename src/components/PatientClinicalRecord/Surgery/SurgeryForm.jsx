import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { insertWithTenant } from '../../../lib/supabaseClient';
import FoxySelect from '../../ui/FoxySelect';
import FoxyDatePicker from '../../ui/FoxyDatePicker';
import FoxyTimePicker from '../../ui/FoxyTimePicker';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';
import { logger } from '../../../lib/logger';

const SurgeryForm = React.memo(({ 
    patient, 
    tenantId, 
    staffMembers,
    onSave,
    onCancel,
    initialData = null
}) => {
    const [surgeryData, setSurgeryData] = useState({
        procedure_name: '',
        procedure_type: 'elective',
        procedure_date: new Date().toISOString().split('T')[0],
        procedure_time: '',
        duration_minutes: '',
        anesthetic_protocol: '',
        pre_anesthetic_medication: '',
        induction_agent: '',
        maintenance_agent: '',
        anesthetic_duration_minutes: '',
        monitoring_notes: '',
        surgical_findings: '',
        complications: '',
        blood_loss_ml: '',
        post_op_medication: '',
        post_op_instructions: '',
        recovery_time_minutes: '',
        surgeon_id: '',
        surgeon_license: '',
        assistant_id: '',
        anesthetist_id: '',
        consent_signed: false,
        follow_up_date: '',
        follow_up_notes: '',
        price: '',
        notes: ''
    });

    useEffect(() => {
        if (initialData) {
            setSurgeryData(initialData);
        }
    }, [initialData]);

    useFormAutoSave('surgery', surgeryData, patient?.id, true);

    const getProcedureTypeLabel = (type) => {
        const labels = {
            'elective': 'Electivo',
            'emergency': 'Emergencia',
            'diagnostic': 'Diagnóstico',
            'therapeutic': 'Terapéutico',
            'other': 'Otro'
        };
        return labels[type] || 'Procedimiento';
    };

    const resetForm = () => {
        setSurgeryData({
            procedure_name: '',
            procedure_type: 'elective',
            procedure_date: new Date().toISOString().split('T')[0],
            procedure_time: '',
            duration_minutes: '',
            anesthetic_protocol: '',
            pre_anesthetic_medication: '',
            induction_agent: '',
            maintenance_agent: '',
            anesthetic_duration_minutes: '',
            monitoring_notes: '',
            surgical_findings: '',
            complications: '',
            blood_loss_ml: '',
            post_op_medication: '',
            post_op_instructions: '',
            recovery_time_minutes: '',
            surgeon_id: '',
            surgeon_license: '',
            assistant_id: '',
            anesthetist_id: '',
            consent_signed: false,
            follow_up_date: '',
            follow_up_notes: '',
            price: '',
            notes: ''
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!tenantId) return;
        
        try {
            const { data, error } = await insertWithTenant('surgical_procedures', {
                patient_id: patient.id,
                procedure_name: surgeryData.procedure_name,
                procedure_type: surgeryData.procedure_type,
                procedure_date: surgeryData.procedure_date,
                procedure_time: surgeryData.procedure_time || null,
                duration_minutes: surgeryData.duration_minutes ? parseInt(surgeryData.duration_minutes) : null,
                anesthetic_protocol: surgeryData.anesthetic_protocol || null,
                pre_anesthetic_medication: surgeryData.pre_anesthetic_medication || null,
                induction_agent: surgeryData.induction_agent || null,
                maintenance_agent: surgeryData.maintenance_agent || null,
                anesthetic_duration_minutes: surgeryData.anesthetic_duration_minutes ? parseInt(surgeryData.anesthetic_duration_minutes) : null,
                monitoring_notes: surgeryData.monitoring_notes || null,
                surgical_findings: surgeryData.surgical_findings || null,
                complications: surgeryData.complications || null,
                blood_loss_ml: surgeryData.blood_loss_ml ? parseInt(surgeryData.blood_loss_ml) : null,
                post_op_medication: surgeryData.post_op_medication || null,
                post_op_instructions: surgeryData.post_op_instructions || null,
                recovery_time_minutes: surgeryData.recovery_time_minutes ? parseInt(surgeryData.recovery_time_minutes) : null,
                surgeon_id: surgeryData.surgeon_id || null,
                surgeon_license: surgeryData.surgeon_license || null,
                assistant_id: surgeryData.assistant_id || null,
                anesthetist_id: surgeryData.anesthetist_id || null,
                consent_signed: surgeryData.consent_signed || false,
                follow_up_date: surgeryData.follow_up_date || null,
                follow_up_notes: surgeryData.follow_up_notes || null,
                notes: surgeryData.notes || null,
                status: 'completed'
            }, tenantId);

            if (error) throw error;

            if (surgeryData.price && parseFloat(surgeryData.price) > 0) {
                try {
                    await insertWithTenant('pending_invoice_items', {
                        patient_id: patient.id,
                        item_category: 'surgical_procedure',
                        source_table: 'surgical_procedures',
                        source_id: data.id,
                        item_name: `Procedimiento Quirúrgico: ${surgeryData.procedure_name} (${getProcedureTypeLabel(surgeryData.procedure_type)})`,
                        item_description: `Procedimiento quirúrgico${surgeryData.duration_minutes ? ` - Duración: ${surgeryData.duration_minutes} min` : ''}`,
                        quantity: 1,
                        unit_price: parseFloat(surgeryData.price),
                        total_price: parseFloat(surgeryData.price),
                        metadata: {
                            procedure_name: surgeryData.procedure_name,
                            procedure_type: surgeryData.procedure_type,
                            procedure_date: surgeryData.procedure_date,
                            duration_minutes: surgeryData.duration_minutes
                        },
                        status: 'pending'
                    }, tenantId);
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                }
            }

            clearFormData('surgery', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess('Procedimiento quirúrgico registrado correctamente.');
        } catch (error) {
            showError('Error al guardar procedimiento quirúrgico: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('surgery', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form surgery-form foxy-glass" onSubmit={handleSubmit}>
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Procedimiento Quirúrgico</h4>
                <button 
                    className="btn-secondary" 
                    type="button"
                    onClick={handleCancel}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5"></path>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Volver
                </button>
            </div>

            <div className="soap-grid">
                <div className="form-group">
                    <label><i className="fi fi-ts-scissors"></i> Nombre del Procedimiento *</label>
                    <input
                        type="text"
                        placeholder="Ej: Ovariohisterectomía, Castración..."
                        value={surgeryData.procedure_name}
                        onChange={(e) => setSurgeryData({ ...surgeryData, procedure_name: e.target.value })}
                        required
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Procedimiento *</label>
                    <FoxySelect
                        value={surgeryData.procedure_type}
                        onChange={(val) => setSurgeryData({ ...surgeryData, procedure_type: val })}
                        options={[
                            { value: 'elective', label: 'Electivo' },
                            { value: 'emergency', label: 'Emergencia' },
                            { value: 'diagnostic', label: 'Diagnóstico' },
                            { value: 'therapeutic', label: 'Terapéutico' },
                            { value: 'other', label: 'Otro' }
                        ]}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar-check"></i> Fecha del Procedimiento *</label>
                    <FoxyDatePicker
                        value={surgeryData.procedure_date}
                        onChange={(val) => setSurgeryData({ ...surgeryData, procedure_date: val })}
                        maxDate={new Date().toISOString().split('T')[0]}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-clock"></i> Hora</label>
                    <FoxyTimePicker
                        value={surgeryData.procedure_time}
                        onChange={(val) => setSurgeryData({ ...surgeryData, procedure_time: val })}
                        start="00:00"
                        end="23:59"
                        stepMinutes={15}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-hourglass-end"></i> Duración (minutos)</label>
                    <input
                        type="number"
                        placeholder="Duración en minutos"
                        value={surgeryData.duration_minutes}
                        onChange={(e) => setSurgeryData({ ...surgeryData, duration_minutes: e.target.value })}
                        min="0"
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-user-doctor"></i> Cirujano</label>
                    <FoxySelect
                        value={surgeryData.surgeon_id}
                        onChange={(val) => {
                            const selectedVet = staffMembers.find(s => s.id === val);
                            setSurgeryData({
                                ...surgeryData,
                                surgeon_id: val,
                                surgeon_license: selectedVet?.license_number || ''
                            });
                        }}
                        options={[
                            { value: '', label: 'Seleccionar cirujano...' },
                            ...(staffMembers && staffMembers.length > 0
                                ? staffMembers.map(vet => ({
                                    value: vet.id,
                                    label: `${vet.name}${vet.specialty ? ` - ${vet.specialty}` : ''}`
                                }))
                                : [{ value: '', label: 'No hay veterinarios disponibles', disabled: true }]
                            )
                        ]}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-file-medical"></i> Protocolo Anestésico</label>
                    <textarea
                        placeholder="Describe el protocolo anestésico utilizado..."
                        value={surgeryData.anesthetic_protocol}
                        onChange={(e) => setSurgeryData({ ...surgeryData, anesthetic_protocol: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-stethoscope"></i> Hallazgos Quirúrgicos</label>
                    <textarea
                        placeholder="Describe los hallazgos durante la cirugía..."
                        value={surgeryData.surgical_findings}
                        onChange={(e) => setSurgeryData({ ...surgeryData, surgical_findings: e.target.value })}
                        rows="4"
                    ></textarea>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-exclamation-triangle"></i> Complicaciones</label>
                    <textarea
                        placeholder="Describe cualquier complicación..."
                        value={surgeryData.complications}
                        onChange={(e) => setSurgeryData({ ...surgeryData, complications: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-treatment"></i> Instrucciones Postoperatorias</label>
                    <textarea
                        placeholder="Instrucciones para el cuidado postoperatorio..."
                        value={surgeryData.post_op_instructions}
                        onChange={(e) => setSurgeryData({ ...surgeryData, post_op_instructions: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-dollar-sign"></i> Precio (Opcional)</label>
                    <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={surgeryData.price}
                        onChange={(e) => setSurgeryData({ ...surgeryData, price: e.target.value })}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Notas</label>
                    <textarea
                        placeholder="Notas adicionales..."
                        value={surgeryData.notes}
                        onChange={(e) => setSurgeryData({ ...surgeryData, notes: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
            </div>

            <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <button type="submit" className="btn-save-form">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    Guardar
                </button>
                <button type="button" className="btn-cancel-form" onClick={handleCancel}>
                    Cancelar
                </button>
            </div>
        </form>
    );
});

SurgeryForm.displayName = 'SurgeryForm';

export default SurgeryForm;
