import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { insertWithTenant } from '../../../lib/supabaseClient';
import FoxySelect from '../../ui/FoxySelect';
import FoxyDatePicker from '../../ui/FoxyDatePicker';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';
import { logger } from '../../../lib/logger';

const TestForm = React.memo(({ 
    patient, 
    tenantId, 
    staffMembers,
    onSave,
    onCancel,
    initialData = null
}) => {
    const [testData, setTestData] = useState({
        test_type: 'hemograma',
        test_name: '',
        test_date: new Date().toISOString().split('T')[0],
        requested_date: new Date().toISOString().split('T')[0],
        reason: '',
        results_text: '',
        interpretation: '',
        laboratory_name: '',
        laboratory_contact: '',
        performed_by: '',
        veterinarian_id: '',
        veterinarian_license: '',
        price: '',
        status: 'completed',
        notes: ''
    });

    useEffect(() => {
        if (initialData) {
            setTestData(initialData);
        }
    }, [initialData]);

    useFormAutoSave('test', testData, patient?.id, true);

    const getTestTypeLabel = (type) => {
        const labels = {
            'hemograma': 'Hemograma Completo',
            'quimica_sanguinea': 'Química Sanguínea',
            'urinálisis': 'Urinálisis',
            'coproparasitoscopico': 'Coproparasitoscópico',
            'radiografia': 'Radiografía',
            'ultrasonido': 'Ultrasonido',
            'serologia': 'Serología',
            'endoscopia': 'Endoscopía',
            'otro': 'Otro Examen'
        };
        return labels[type] || 'Examen Complementario';
    };

    const resetForm = () => {
        setTestData({
            test_type: 'hemograma',
            test_name: '',
            test_date: new Date().toISOString().split('T')[0],
            requested_date: new Date().toISOString().split('T')[0],
            reason: '',
            results_text: '',
            interpretation: '',
            laboratory_name: '',
            laboratory_contact: '',
            performed_by: '',
            veterinarian_id: '',
            veterinarian_license: '',
            price: '',
            status: 'completed',
            notes: ''
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const { data, error } = await supabase
                .from('laboratory_tests')
                .insert([{
                    patient_id: patient.id,
                    test_type: testData.test_type,
                    test_name: testData.test_name || getTestTypeLabel(testData.test_type),
                    test_date: testData.test_date,
                    requested_date: testData.requested_date || testData.test_date,
                    reason: testData.reason || null,
                    results_text: testData.results_text || null,
                    interpretation: testData.interpretation || null,
                    laboratory_name: testData.laboratory_name || null,
                    laboratory_contact: testData.laboratory_contact || null,
                    performed_by: testData.performed_by || null,
                    veterinarian_id: testData.veterinarian_id || null,
                    veterinarian_license: testData.veterinarian_license || null,
                    status: testData.status || 'completed',
                    notes: testData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            if (testData.price && parseFloat(testData.price) > 0) {
                try {
                    await insertWithTenant('pending_invoice_items', {
                        patient_id: patient.id,
                        item_category: 'laboratory_test',
                        source_table: 'laboratory_tests',
                        source_id: data.id,
                        item_name: `Examen: ${testData.test_name || getTestTypeLabel(testData.test_type)}`,
                        item_description: `Examen complementario${testData.laboratory_name ? ` - Laboratorio: ${testData.laboratory_name}` : ''}`,
                        quantity: 1,
                        unit_price: parseFloat(testData.price),
                        total_price: parseFloat(testData.price),
                        metadata: {
                            test_type: testData.test_type,
                            test_name: testData.test_name,
                            test_date: testData.test_date,
                            laboratory_name: testData.laboratory_name
                        },
                        status: 'pending'
                    }, tenantId);
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                }
            }

            clearFormData('test', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess('Examen complementario registrado correctamente.');
        } catch (error) {
            showError('Error al guardar examen complementario: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('test', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form test-form foxy-glass" onSubmit={handleSubmit}>
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Examen Complementario</h4>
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
                    <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Examen *</label>
                    <FoxySelect
                        value={testData.test_type}
                        onChange={(val) => {
                            setTestData({ ...testData, test_type: val, test_name: getTestTypeLabel(val) });
                        }}
                        options={[
                            { value: 'hemograma', label: 'Hemograma' },
                            { value: 'quimica_sanguinea', label: 'Química Sanguínea' },
                            { value: 'urinálisis', label: 'Urinálisis' },
                            { value: 'coproparasitoscopico', label: 'Coproparasitoscópico' },
                            { value: 'radiografia', label: 'Radiografía' },
                            { value: 'ultrasonido', label: 'Ultrasonido' },
                            { value: 'serologia', label: 'Serología' },
                            { value: 'endoscopia', label: 'Endoscopía' },
                            { value: 'otro', label: 'Otro' }
                        ]}
                        placeholder="Seleccionar tipo"
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-file-medical"></i> Nombre del Examen *</label>
                    <input
                        type="text"
                        placeholder="Ej: Hemograma completo, Radiografía de tórax..."
                        value={testData.test_name}
                        onChange={(e) => setTestData({ ...testData, test_name: e.target.value })}
                        required
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar-check"></i> Fecha del Examen *</label>
                    <FoxyDatePicker
                        value={testData.test_date}
                        onChange={(val) => setTestData({ ...testData, test_date: val })}
                        maxDate={new Date().toISOString().split('T')[0]}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar"></i> Fecha de Solicitud</label>
                    <FoxyDatePicker
                        value={testData.requested_date}
                        onChange={(val) => setTestData({ ...testData, requested_date: val })}
                        maxDate={new Date().toISOString().split('T')[0]}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-clipboard-question"></i> Motivo del Examen</label>
                    <input
                        type="text"
                        placeholder="Motivo por el cual se solicitó el examen..."
                        value={testData.reason}
                        onChange={(e) => setTestData({ ...testData, reason: e.target.value })}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-file-medical-alt"></i> Resultados</label>
                    <textarea
                        placeholder="Ingresa los resultados del examen..."
                        value={testData.results_text}
                        onChange={(e) => setTestData({ ...testData, results_text: e.target.value })}
                        rows="4"
                    ></textarea>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-stethoscope"></i> Interpretación</label>
                    <textarea
                        placeholder="Interpretación de los resultados por el veterinario..."
                        value={testData.interpretation}
                        onChange={(e) => setTestData({ ...testData, interpretation: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-building"></i> Laboratorio</label>
                    <input
                        type="text"
                        placeholder="Nombre del laboratorio"
                        value={testData.laboratory_name}
                        onChange={(e) => setTestData({ ...testData, laboratory_name: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-phone"></i> Contacto del Laboratorio</label>
                    <input
                        type="text"
                        placeholder="Teléfono o email"
                        value={testData.laboratory_contact}
                        onChange={(e) => setTestData({ ...testData, laboratory_contact: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-user-doctor"></i> Veterinario</label>
                    <FoxySelect
                        value={testData.veterinarian_id}
                        onChange={(val) => {
                            const selectedVet = staffMembers.find(s => s.id === val);
                            setTestData({
                                ...testData,
                                veterinarian_id: val,
                                veterinarian_license: selectedVet?.license_number || ''
                            });
                        }}
                        options={[
                            { value: '', label: 'Seleccionar veterinario...' },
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
                <div className="form-group">
                    <label><i className="fi fi-ts-dollar-sign"></i> Precio (Opcional)</label>
                    <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={testData.price}
                        onChange={(e) => setTestData({ ...testData, price: e.target.value })}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Notas</label>
                    <textarea
                        placeholder="Notas adicionales..."
                        value={testData.notes}
                        onChange={(e) => setTestData({ ...testData, notes: e.target.value })}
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

TestForm.displayName = 'TestForm';

export default TestForm;
