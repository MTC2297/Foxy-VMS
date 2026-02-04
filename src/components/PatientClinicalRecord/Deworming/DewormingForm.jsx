import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import FoxyCombobox from '../../ui/FoxyCombobox';
import FoxySelect from '../../ui/FoxySelect';
import FoxyDatePicker from '../../ui/FoxyDatePicker';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';
import { logger } from '../../../lib/logger';

const DewormingForm = React.memo(({ 
    patient, 
    tenantId, 
    staffMembers,
    medicationsCatalog,
    medicationOptions,
    onMedicationSelect,
    onSave,
    onCancel,
    initialData = null
}) => {
    const { showSuccess, showError } = useToast();
    const [dewormingData, setDewormingData] = useState({
        product_name: '',
        active_ingredient: '',
        batch_number: '',
        administration_date: new Date().toISOString().split('T')[0],
        administration_route: 'Oral',
        price: '',
        dose: '',
        weight_at_time: '',
        next_due_date: '',
        veterinarian_id: '',
        veterinarian_license: '',
        notes: ''
    });
    const [addMedicationToCatalog, setAddMedicationToCatalog] = useState(false);

    useEffect(() => {
        if (initialData) {
            logger.debug('Cargando datos iniciales en DewormingForm:', initialData);
            setDewormingData(prevData => ({
                ...prevData,
                ...initialData
            }));
        } else {
            // Si no hay initialData, resetear al estado inicial
            setDewormingData({
                product_name: '',
                active_ingredient: '',
                batch_number: '',
                administration_date: new Date().toISOString().split('T')[0],
                administration_route: 'Oral',
                price: '',
                dose: '',
                weight_at_time: '',
                next_due_date: '',
                veterinarian_id: '',
                veterinarian_license: '',
                notes: ''
            });
        }
    }, [initialData]);

    useFormAutoSave('deworming', dewormingData, patient?.id, true);

    const resetForm = () => {
        setDewormingData({
            product_name: '',
            active_ingredient: '',
            batch_number: '',
            administration_date: new Date().toISOString().split('T')[0],
            administration_route: 'Oral',
            price: '',
            dose: '',
            weight_at_time: '',
            next_due_date: '',
            veterinarian_id: '',
            veterinarian_license: '',
            notes: ''
        });
        setAddMedicationToCatalog(false);
    };

    const addMedicationToCatalogFunc = async () => {
        if (!dewormingData.product_name || !dewormingData.active_ingredient) {
            alert('Por favor completa al menos el nombre y principio activo para agregarlo al catálogo.');
            return false;
        }

        try {
            const { data, error } = await supabase
                .from('medications_catalog')
                .insert([{
                    name: dewormingData.product_name,
                    active_ingredient: dewormingData.active_ingredient,
                    active_ingredients: dewormingData.active_ingredient ? [dewormingData.active_ingredient] : [],
                    species: [],
                    administration_route: dewormingData.administration_route || 'Oral',
                    typical_dose: dewormingData.dose || null,
                    form: null,
                    is_active: true
                }])
                .select('*')
                .single();

            if (error) {
                if (error.code === '23505') {
                    showError('Este medicamento ya existe en el catálogo.');
                } else {
                    throw error;
                }
                return false;
            }
            return true;
        } catch (error) {
            showError('Error al agregar medicamento al catálogo: ' + error.message);
            return false;
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (addMedicationToCatalog) {
                const added = await addMedicationToCatalogFunc();
                if (added) {
                    alert('✅ Medicamento agregado al catálogo correctamente.');
                }
            }

            const { data, error } = await supabase
                .from('deworming')
                .insert([{
                    patient_id: patient.id,
                    product_name: dewormingData.product_name,
                    active_ingredient: dewormingData.active_ingredient || null,
                    batch_number: dewormingData.batch_number || null,
                    administration_date: dewormingData.administration_date,
                    administration_route: dewormingData.administration_route,
                    dose: dewormingData.dose || null,
                    weight_at_time: dewormingData.weight_at_time || null,
                    next_due_date: dewormingData.next_due_date || null,
                    veterinarian_id: dewormingData.veterinarian_id || null,
                    veterinarian_license: dewormingData.veterinarian_license || null,
                    notes: dewormingData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            if (dewormingData.price && parseFloat(dewormingData.price) > 0) {
                try {
                    await supabase
                        .from('pending_invoice_items')
                        .insert([{
                            patient_id: patient.id,
                            item_category: 'service',
                            source_table: 'deworming',
                            source_id: data.id,
                            item_name: `Desparasitaci?n: ${dewormingData.product_name}`,
                            item_description: `Desparasitaci?n${dewormingData.batch_number ? ` - Lote: ${dewormingData.batch_number}` : ''}`,
                            quantity: 1,
                            unit_price: parseFloat(dewormingData.price),
                            total_price: parseFloat(dewormingData.price),
                            metadata: {
                                product_name: dewormingData.product_name,
                                administration_date: dewormingData.administration_date
                            },
                            status: 'pending'
                        }]);
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                }
            }

            clearFormData('deworming', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess('Desparasitación registrada correctamente.');
        } catch (error) {
            showError('Error al guardar desparasitación: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('deworming', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form deworming-form foxy-glass" onSubmit={handleSubmit}>
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nueva Desparasitación</h4>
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
                    <label><i className="fi fi-ts-box-alt"></i> Nombre del Producto</label>
                    <FoxyCombobox
                        value={dewormingData.product_name || ''}
                        onChange={(val) => {
                            // Buscar el medicamento seleccionado en el catálogo
                            const selectedMedication = medicationsCatalog?.find(m => m && m.name === val);
                            if (selectedMedication) {
                                // Si se encuentra en el catálogo, cargar todos sus datos
                                setDewormingData({
                                    ...dewormingData,
                                    product_name: selectedMedication.name,
                                    active_ingredient: selectedMedication.active_ingredient || '',
                                    administration_route: selectedMedication.administration_route || 'Oral',
                                    dose: selectedMedication.typical_dose || ''
                                });
                                setAddMedicationToCatalog(false);
                            } else {
                                // Si no se encuentra, es una entrada personalizada
                                setDewormingData({ ...dewormingData, product_name: val });
                                setAddMedicationToCatalog(true);
                            }
                            // Llamar a la función callback si existe (para compatibilidad)
                            if (onMedicationSelect) {
                                onMedicationSelect(val);
                            }
                        }}
                        options={medicationOptions || []}
                        placeholder="Buscar producto de desparasitaci?n..."
                        allowCustom={true}
                    />
                    {addMedicationToCatalog && dewormingData.product_name && (
                        <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: 'rgba(44, 110, 145, 0.1)', borderRadius: '8px', border: '1px solid var(--primary-color)' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                                <input
                                    type="checkbox"
                                    checked={addMedicationToCatalog}
                                    onChange={(e) => setAddMedicationToCatalog(e.target.checked)}
                                    style={{ cursor: 'pointer' }}
                                />
                                <span>Agregar &quot;{dewormingData.product_name || ''}&quot; al catálogo</span>
                            </label>
                        </div>
                    )}
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-flask"></i> Principio Activo</label>
                    <input
                        type="text"
                        placeholder="Principio activo del producto"
                        value={dewormingData.active_ingredient}
                        onChange={(e) => setDewormingData({ ...dewormingData, active_ingredient: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-barcode"></i> Número de Lote</label>
                    <input
                        type="text"
                        placeholder="Número de lote"
                        value={dewormingData.batch_number}
                        onChange={(e) => setDewormingData({ ...dewormingData, batch_number: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar"></i> Fecha de Administración</label>
                    <FoxyDatePicker
                        value={dewormingData.administration_date}
                        onChange={(val) => setDewormingData({ ...dewormingData, administration_date: val })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-syringe"></i> Vía de Administración</label>
                    <FoxySelect
                        value={dewormingData.administration_route}
                        onChange={(val) => setDewormingData({ ...dewormingData, administration_route: val })}
                        options={[
                            { value: 'Oral', label: 'Oral' },
                            { value: 'Subcutánea', label: 'Subcutánea' },
                            { value: 'Tópica', label: 'Tópica' }
                        ]}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-scale"></i> Dosis</label>
                    <input
                        type="text"
                        placeholder="Dosis administrada"
                        value={dewormingData.dose}
                        onChange={(e) => setDewormingData({ ...dewormingData, dose: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-weight"></i> Peso al Momento (kg)</label>
                    <input
                        type="number"
                        step="0.1"
                        placeholder="Peso"
                        value={dewormingData.weight_at_time}
                        onChange={(e) => setDewormingData({ ...dewormingData, weight_at_time: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar-check"></i> Próxima Desparasitación</label>
                    <FoxyDatePicker
                        value={dewormingData.next_due_date}
                        onChange={(val) => setDewormingData({ ...dewormingData, next_due_date: val })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-user-doctor"></i> Veterinario</label>
                    <FoxySelect
                        value={dewormingData.veterinarian_id}
                        onChange={(val) => {
                            const selectedVet = staffMembers.find(s => s.id === val);
                            setDewormingData({
                                ...dewormingData,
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
                        value={dewormingData.price}
                        onChange={(e) => setDewormingData({ ...dewormingData, price: e.target.value })}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Notas</label>
                    <textarea
                        placeholder="Notas adicionales..."
                        value={dewormingData.notes}
                        onChange={(e) => setDewormingData({ ...dewormingData, notes: e.target.value })}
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

DewormingForm.displayName = 'DewormingForm';

export default DewormingForm;
