import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import FoxySelect from '../../ui/FoxySelect';
import FoxyDatePicker from '../../ui/FoxyDatePicker';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';

const MedicalHistoryForm = React.memo(({ 
    patient, 
    tenantId, 
    onSave,
    onCancel,
    initialData = null
}) => {
    const { showSuccess, showError } = useToast();
    const [historyData, setHistoryData] = useState({
        history_type: 'previous_illness',
        custom_type: '',
        description: '',
        date_occurred: '',
        medication_name: '',
        medication_dose: '',
        medication_frequency: '',
        adverse_reaction_details: '',
        notes: ''
    });

    useEffect(() => {
        if (initialData) {
            setHistoryData(initialData);
        }
    }, [initialData]);

    useFormAutoSave('medical-history', historyData, patient?.id, true);

    const resetForm = () => {
        setHistoryData({
            history_type: 'previous_illness',
            custom_type: '',
            description: '',
            date_occurred: '',
            medication_name: '',
            medication_dose: '',
            medication_frequency: '',
            adverse_reaction_details: '',
            notes: ''
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (historyData.history_type === 'other' && !historyData.custom_type?.trim()) {
            alert('Por favor, especifica el tipo de antecedente cuando seleccionas "Otro".');
            return;
        }
        
        try {
            let notes = historyData.notes || '';
            if (historyData.history_type === 'other' && historyData.custom_type?.trim()) {
                notes = `[Tipo personalizado: ${historyData.custom_type}]${notes ? '\n\n' + notes : ''}`;
            }
            
            const { data, error } = await supabase
                .from('patient_medical_history')
                .insert([{
                    patient_id: patient.id,
                    history_type: historyData.history_type,
                    description: historyData.description,
                    date_occurred: historyData.date_occurred || null,
                    medication_name: historyData.medication_name || null,
                    medication_dose: historyData.medication_dose || null,
                    medication_frequency: historyData.medication_frequency || null,
                    adverse_reaction_details: historyData.adverse_reaction_details || null,
                    notes: notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            clearFormData('medical-history', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess('Antecedente médico guardado correctamente.');
        } catch (error) {
            showError('Error al guardar antecedente médico: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('medical-history', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form medical-history-form foxy-glass" onSubmit={handleSubmit}>
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Antecedente Médico</h4>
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
                    <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Antecedente</label>
                    <FoxySelect
                        value={historyData.history_type}
                        onChange={(val) => setHistoryData({ ...historyData, history_type: val, custom_type: val === 'other' ? historyData.custom_type : '' })}
                        options={[
                            { value: 'previous_illness', label: 'Enfermedad Previa' },
                            { value: 'surgery', label: 'Cirugía Anterior' },
                            { value: 'current_medication', label: 'Medicación Actual' },
                            { value: 'adverse_reaction', label: 'Reacción Adversa a Fármaco' },
                            { value: 'allergy', label: 'Alergia' },
                            { value: 'other', label: 'Otro' }
                        ]}
                        placeholder="Seleccionar tipo"
                    />
                </div>

                {historyData.history_type === 'other' && (
                    <div className="form-group">
                        <label><i className="fi fi-ts-edit"></i> Especificar Tipo de Antecedente</label>
                        <input
                            type="text"
                            placeholder="Ej: Condición genética, Tratamiento previo..."
                            value={historyData.custom_type}
                            onChange={(e) => setHistoryData({ ...historyData, custom_type: e.target.value })}
                            required
                        />
                    </div>
                )}

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Descripción *</label>
                    <textarea
                        placeholder="Describe el antecedente médico..."
                        value={historyData.description}
                        onChange={(e) => setHistoryData({ ...historyData, description: e.target.value })}
                        required
                        rows="3"
                    ></textarea>
                </div>

                <div className="form-group">
                    <label><i className="fi fi-ts-calendar"></i> Fecha de Ocurrencia</label>
                    <FoxyDatePicker
                        value={historyData.date_occurred}
                        onChange={(val) => setHistoryData({ ...historyData, date_occurred: val })}
                        maxDate={new Date().toISOString().split('T')[0]}
                    />
                </div>

                {(historyData.history_type === 'current_medication' || historyData.history_type === 'adverse_reaction') && (
                    <div className="form-group">
                        <label><i className="fi fi-ts-pills"></i> Nombre del Medicamento</label>
                        <input
                            type="text"
                            placeholder="Nombre del medicamento"
                            value={historyData.medication_name}
                            onChange={(e) => setHistoryData({ ...historyData, medication_name: e.target.value })}
                        />
                    </div>
                )}

                {historyData.history_type === 'current_medication' && (
                    <>
                        <div className="form-group">
                            <label><i className="fi fi-ts-syringe"></i> Dosis</label>
                            <input
                                type="text"
                                placeholder="Ej: 10mg, 1 tableta..."
                                value={historyData.medication_dose}
                                onChange={(e) => setHistoryData({ ...historyData, medication_dose: e.target.value })}
                            />
                        </div>
                        <div className="form-group">
                            <label><i className="fi fi-ts-clock"></i> Frecuencia</label>
                            <input
                                type="text"
                                placeholder="Ej: Cada 8 horas, 2 veces al día..."
                                value={historyData.medication_frequency}
                                onChange={(e) => setHistoryData({ ...historyData, medication_frequency: e.target.value })}
                            />
                        </div>
                    </>
                )}

                {historyData.history_type === 'adverse_reaction' && (
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label><i className="fi fi-ts-exclamation-triangle"></i> Detalles de la Reacción Adversa</label>
                        <textarea
                            placeholder="Describe la reacción adversa observada..."
                            value={historyData.adverse_reaction_details}
                            onChange={(e) => setHistoryData({ ...historyData, adverse_reaction_details: e.target.value })}
                            rows="3"
                        ></textarea>
                    </div>
                )}

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Notas Adicionales</label>
                    <textarea
                        placeholder="Información adicional relevante..."
                        value={historyData.notes}
                        onChange={(e) => setHistoryData({ ...historyData, notes: e.target.value })}
                        rows="2"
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

MedicalHistoryForm.displayName = 'MedicalHistoryForm';

export default MedicalHistoryForm;
