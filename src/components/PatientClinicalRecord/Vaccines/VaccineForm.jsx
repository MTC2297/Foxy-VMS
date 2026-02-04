import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import FoxyCombobox from '../../ui/FoxyCombobox';
import FoxySelect from '../../ui/FoxySelect';
import FoxyDatePicker from '../../ui/FoxyDatePicker';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';
import { logger } from '../../../lib/logger';

const VaccineForm = React.memo(({ 
    patient, 
    tenantId, 
    staffMembers,
    vaccinesCatalog,
    vaccineOptions,
    onVaccineSelect,
    onSave,
    onCancel,
    initialData = null
}) => {
    const { showSuccess, showError } = useToast();
    const [vaccineData, setVaccineData] = useState({
        vaccine_name: '',
        vaccine_type: '',
        batch_number: '',
        dose_number: '',
        administration_date: new Date().toISOString().split('T')[0],
        administration_route: 'Subcutánea',
        administration_site: '',
        next_due_date: '',
        veterinarian_id: '',
        veterinarian_license: '',
        price: '',
        notes: ''
    });
    const [addVaccineToCatalog, setAddVaccineToCatalog] = useState(false);

    useEffect(() => {
        if (initialData) {
            logger.debug('Cargando datos iniciales en VaccineForm:', initialData);
            setVaccineData(prevData => ({
                ...prevData,
                ...initialData
            }));
        } else {
            // Si no hay initialData, resetear al estado inicial
            setVaccineData({
                vaccine_name: '',
                vaccine_type: '',
                batch_number: '',
                dose_number: '',
                administration_date: new Date().toISOString().split('T')[0],
                administration_route: 'Subcutánea',
                administration_site: '',
                next_due_date: '',
                veterinarian_id: '',
                veterinarian_license: '',
                price: '',
                notes: ''
            });
        }
    }, [initialData]);

    useFormAutoSave('vaccine', vaccineData, patient?.id, true);

    const resetForm = () => {
        setVaccineData({
            vaccine_name: '',
            vaccine_type: '',
            batch_number: '',
            dose_number: '',
            administration_date: new Date().toISOString().split('T')[0],
            administration_route: 'Subcutánea',
            administration_site: '',
            next_due_date: '',
            veterinarian_id: '',
            veterinarian_license: '',
            price: '',
            notes: ''
        });
        setAddVaccineToCatalog(false);
    };

    const addVaccineToCatalogFunc = async () => {
        if (!vaccineData.vaccine_name || !vaccineData.vaccine_type) {
            alert('Por favor completa al menos el nombre y tipo de vacuna para agregarla al catálogo.');
            return false;
        }

        try {
            const { data, error } = await supabase
                .from('vaccines_catalog')
                .insert([{
                    name: vaccineData.vaccine_name,
                    vaccine_type: vaccineData.vaccine_type,
                    species: [],
                    administration_route: vaccineData.administration_route || 'Subcutánea',
                    typical_dose: vaccineData.typical_dose || null,
                    frequency_days: null,
                    is_active: true
                }])
                .select('*')
                .single();

            if (error) {
                if (error.code === '23505') {
                    showError('Esta vacuna ya existe en el catálogo.');
                } else {
                    throw error;
                }
                return false;
            }
            return true;
        } catch (error) {
            showError('Error al agregar vacuna al catálogo: ' + error.message);
            return false;
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (addVaccineToCatalog) {
                const added = await addVaccineToCatalogFunc();
                if (added) {
                    alert('✅ Vacuna agregada al catálogo correctamente.');
                }
            }

            const { data, error } = await supabase
                .from('vaccinations')
                .insert([{
                    patient_id: patient.id,
                    vaccine_name: vaccineData.vaccine_name,
                    vaccine_type: vaccineData.vaccine_type || null,
                    batch_number: vaccineData.batch_number || null,
                    dose_number: vaccineData.dose_number ? parseInt(vaccineData.dose_number) : null,
                    administration_date: vaccineData.administration_date,
                    administration_route: vaccineData.administration_route,
                    administration_site: vaccineData.administration_site || null,
                    next_due_date: vaccineData.next_due_date || null,
                    veterinarian_id: vaccineData.veterinarian_id || null,
                    veterinarian_license: vaccineData.veterinarian_license || null,
                    notes: vaccineData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            if (vaccineData.price && parseFloat(vaccineData.price) > 0) {
                try {
                    await supabase
                        .from('pending_invoice_items')
                        .insert([{
                            patient_id: patient.id,
                            item_category: 'service',
                            source_table: 'vaccinations',
                            source_id: data.id,
                            item_name: `Vacunación: ${vaccineData.vaccine_name}${vaccineData.vaccine_type ? ` (${vaccineData.vaccine_type})` : ''}`,
                            item_description: `Vacuna administrada${vaccineData.batch_number ? ` - Lote: ${vaccineData.batch_number}` : ''}`,
                            quantity: 1,
                            unit_price: parseFloat(vaccineData.price),
                            total_price: parseFloat(vaccineData.price),
                            metadata: {
                                vaccine_name: vaccineData.vaccine_name,
                                vaccine_type: vaccineData.vaccine_type,
                                batch_number: vaccineData.batch_number,
                                administration_date: vaccineData.administration_date
                            },
                            status: 'pending'
                        }]);
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                }
            }

            clearFormData('vaccine', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess('Vacuna registrada correctamente.');
        } catch (error) {
            showError('Error al guardar vacuna: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('vaccine', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form vaccine-form foxy-glass" onSubmit={handleSubmit}>
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nueva Vacuna</h4>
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
                    <label><i className="fi fi-ts-box-alt"></i> Nombre de la Vacuna</label>
                    <FoxyCombobox
                        value={vaccineData.vaccine_name || ''}
                        onChange={(val) => {
                            // Buscar la vacuna seleccionada en el catálogo
                            const selectedVaccine = vaccinesCatalog?.find(v => v && v.name === val);
                            if (selectedVaccine) {
                                // Si se encuentra en el catálogo, cargar todos sus datos
                                setVaccineData({
                                    ...vaccineData,
                                    vaccine_name: selectedVaccine.name,
                                    vaccine_type: selectedVaccine.vaccine_type || '',
                                    administration_route: selectedVaccine.administration_route || 'Subcutánea',
                                });
                                setAddVaccineToCatalog(false);
                            } else {
                                // Si no se encuentra, es una entrada personalizada
                                setVaccineData({ ...vaccineData, vaccine_name: val });
                                setAddVaccineToCatalog(true);
                            }
                            // Llamar a la función callback si existe (para compatibilidad)
                            if (onVaccineSelect) {
                                onVaccineSelect(val);
                            }
                        }}
                        options={vaccineOptions || []}
                        placeholder="Buscar vacuna (ej: Triple Felina, Rabia, DHPP)..."
                        allowCustom={true}
                    />
                    {addVaccineToCatalog && vaccineData.vaccine_name && (
                        <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: 'rgba(44, 110, 145, 0.1)', borderRadius: '8px', border: '1px solid var(--primary-color)' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                                <input
                                    type="checkbox"
                                    checked={addVaccineToCatalog}
                                    onChange={(e) => setAddVaccineToCatalog(e.target.checked)}
                                    style={{ cursor: 'pointer' }}
                                />
                                <span>Agregar &quot;{vaccineData.vaccine_name || ''}&quot; al catálogo</span>
                            </label>
                        </div>
                    )}
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-tag"></i> Tipo de Vacuna</label>
                    <input
                        type="text"
                        placeholder="Ej: Polivalente, Monovalente..."
                        value={vaccineData.vaccine_type}
                        onChange={(e) => setVaccineData({ ...vaccineData, vaccine_type: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-barcode"></i> Número de Lote</label>
                    <input
                        type="text"
                        placeholder="Número de lote del producto"
                        value={vaccineData.batch_number}
                        onChange={(e) => setVaccineData({ ...vaccineData, batch_number: e.target.value })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar"></i> Fecha de Administración</label>
                    <FoxyDatePicker
                        value={vaccineData.administration_date}
                        onChange={(val) => setVaccineData({ ...vaccineData, administration_date: val })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-syringe"></i> Vía de Administración</label>
                    <FoxySelect
                        value={vaccineData.administration_route}
                        onChange={(val) => setVaccineData({ ...vaccineData, administration_route: val })}
                        options={[
                            { value: 'Subcutánea', label: 'Subcutánea' },
                            { value: 'Intramuscular', label: 'Intramuscular' },
                            { value: 'Intranasal', label: 'Intranasal' },
                            { value: 'Oral', label: 'Oral' }
                        ]}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-calendar-check"></i> Próxima Dosis</label>
                    <FoxyDatePicker
                        value={vaccineData.next_due_date}
                        onChange={(val) => setVaccineData({ ...vaccineData, next_due_date: val })}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-user-doctor"></i> Veterinario</label>
                    <FoxySelect
                        value={vaccineData.veterinarian_id}
                        onChange={(val) => {
                            const selectedVet = staffMembers.find(s => s.id === val);
                            setVaccineData({
                                ...vaccineData,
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
                        value={vaccineData.price}
                        onChange={(e) => setVaccineData({ ...vaccineData, price: e.target.value })}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Notas</label>
                    <textarea
                        placeholder="Notas adicionales..."
                        value={vaccineData.notes}
                        onChange={(e) => setVaccineData({ ...vaccineData, notes: e.target.value })}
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

VaccineForm.displayName = 'VaccineForm';

export default VaccineForm;
