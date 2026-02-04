import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { insertWithTenant, updateWithTenant } from '../lib/supabaseClient';
import FoxySelect from './ui/FoxySelect';
import ModalShell from './ui/ModalShell';
import './AddServiceModal.css';

const AddServiceModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { tenantId } = useTenant();
    const defaultData = {
        name: '',
        description: '',
        category: 'Consulta',
        price: '',
        duration: 30,
        status: 'Activo'
    };

    const [formData, setFormData] = useState(defaultData);
    const [saving, setSaving] = useState(false);

    const isEdit = !!(initialData && initialData.id);

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setFormData(initialData);
            } else {
                setFormData(defaultData);
            }
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const dataToSave = {
                name: formData.name,
                description: formData.description || null,
                category: formData.category,
                price: parseFloat(formData.price) || 0.00,
                duration: formData.duration ? parseInt(formData.duration) : null,
                status: formData.status || 'Activo'
            };

            if (isEdit) {
                const { error } = await updateWithTenant('services', initialData.id, dataToSave, tenantId);
                if (error) throw error;
            } else {
                const { error } = await insertWithTenant('services', dataToSave, tenantId);
                if (error) throw error;
            }

            onSuccess();
            onClose();
            setFormData(defaultData);
        } catch (error) {
            showError('Error al guardar servicio: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    const modalContent = (
        <ModalShell
            isOpen={true}
            onClose={onClose}
            title={isEdit ? (<><i className='fi fi-ts-pencil-field'></i> Editar Servicio</>) : (<><i className='fi fi-ts-plus-circle'></i> Nuevo Servicio</>)}
            contentClassName="service-modal"
            overlayClickCloses={true}
            footer={
                <>
                    <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
                    <button type="submit" form="service-form" className="btn-save" disabled={saving}>
                        {saving ? 'Guardando...' : (isEdit ? 'Actualizar Servicio' : 'Guardar Servicio')}
                    </button>
                </>
            }
        >
                <form id="service-form" onSubmit={handleSubmit} className="service-form">
                    <div className="form-group">
                        <label><i className="fi fi-ts-stethoscope"></i> Nombre del Servicio</label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Ej: Consulta General, Vacunación, Cirugía..."
                        />
                    </div>

                    <div className="form-group">
                        <label><i className="fi fi-ts-file-text"></i> Descripción</label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Descripción detallada del servicio..."
                            rows="3"
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label><i className="fi fi-ts-layers"></i> Categoría</label>
                            <FoxySelect
                                value={formData.category}
                                onChange={(val) => setFormData({ ...formData, category: val })}
                                options={[
                                    { value: 'Consulta', label: 'Consulta' },
                                    { value: 'Vacunación', label: 'Vacunación' },
                                    { value: 'Cirugía', label: 'Cirugía' },
                                    { value: 'Tratamiento', label: 'Tratamiento' },
                                    { value: 'Odontología', label: 'Odontología' },
                                    { value: 'Diagnóstico', label: 'Diagnóstico' },
                                    { value: 'Laboratorio', label: 'Laboratorio' },
                                    { value: 'Urgencia', label: 'Urgencia' }
                                ]}
                                placeholder="Seleccionar categoría"
                            />
                        </div>
                        <div className="form-group">
                            <label><i className="fi fi-ts-dollar"></i> Precio ($)</label>
                            <input
                                type="number"
                                step="0.01"
                                required
                                min="0"
                                value={formData.price}
                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label><i className="fi fi-ts-clock"></i> Duración (minutos)</label>
                            <input
                                type="number"
                                min="1"
                                value={formData.duration}
                                onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 30 })}
                                placeholder="30"
                            />
                        </div>
                        <div className="form-group">
                            <label><i className="fi fi-ts-check-circle"></i> Estado</label>
                            <FoxySelect
                                value={formData.status}
                                onChange={(val) => setFormData({ ...formData, status: val })}
                                options={[
                                    { value: 'Activo', label: 'Activo' },
                                    { value: 'Inactivo', label: 'Inactivo' }
                                ]}
                                placeholder="Seleccionar estado"
                            />
                        </div>
                    </div>
                </form>
        </ModalShell>
    );

    // Renderizar el modal fuera del contenedor usando Portal
    return createPortal(modalContent, document.body);
};

export default AddServiceModal;
