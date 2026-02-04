import React, { useState } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import './TenantSelector.css';

const MOTHERVET_ID = '00000000-0000-0000-0000-000000000001';

const TenantSelector = () => {
    const { currentTenant, tenants, changeTenant, createTenant, isMotherVet } = useTenant();
    const { showError } = useToast();
    const [isOpen, setIsOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [newTenantName, setNewTenantName] = useState('');

    const handleCreateTenant = async (e) => {
        e.preventDefault();
        if (!newTenantName.trim()) return;

        setIsCreating(true);
        try {
            const { data, error } = await createTenant({
                name: newTenantName.trim(),
                business_name: newTenantName.trim()
            });

            if (error) {
                showError('Error al crear veterinaria: ' + error.message);
            } else {
                setNewTenantName('');
                setIsCreating(false);
                if (data) {
                    changeTenant(data);
                }
            }
        } catch (error) {
            showError('Error al crear veterinaria: ' + error.message);
        } finally {
            setIsCreating(false);
        }
    };

    if (!currentTenant) {
        return (
            <div className="tenant-selector-loading">
                <i className="fi fi-ts-spinner"></i> Cargando veterinarias...
            </div>
        );
    }

    return (
        <div className="tenant-selector">
            <button
                className="tenant-selector-btn"
                onClick={() => setIsOpen(!isOpen)}
                title="Cambiar veterinaria"
            >
                <i className="fi fi-ts-building"></i>
                <span className="tenant-name">{currentTenant.name}</span>
                <i className={`fi fi-ts-chevron-down ${isOpen ? 'open' : ''}`}></i>
            </button>

            {isOpen && (
                <>
                    <div className="tenant-selector-overlay" onClick={() => setIsOpen(false)}></div>
                    <div className="tenant-selector-dropdown">
                        <div className="tenant-selector-header">
                            <h3>Seleccionar Veterinaria</h3>
                            <button
                                className="tenant-selector-close"
                                onClick={() => setIsOpen(false)}
                                title="Cerrar"
                            >
                                <i className="fi fi-ts-cross"></i>
                            </button>
                        </div>

                        <div className="tenant-selector-list">
                            {tenants.map((tenant) => (
                                <button
                                    key={tenant.id}
                                    className={`tenant-selector-item ${currentTenant.id === tenant.id ? 'active' : ''}`}
                                    onClick={() => {
                                        changeTenant(tenant);
                                        setIsOpen(false);
                                    }}
                                >
                                    <div className="tenant-selector-item-info">
                                        <span className="tenant-selector-item-name">{tenant.name}</span>
                                        {tenant.business_name && tenant.business_name !== tenant.name && (
                                            <span className="tenant-selector-item-business">{tenant.business_name}</span>
                                        )}
                                    </div>
                                    {currentTenant.id === tenant.id && (
                                        <i className="fi fi-ts-check"></i>
                                    )}
                                </button>
                            ))}
                        </div>

                        {isMotherVet && (
                            <div className="tenant-selector-create">
                                <form onSubmit={handleCreateTenant}>
                                    <input
                                        type="text"
                                        placeholder="Nombre de nueva veterinaria"
                                        value={newTenantName}
                                        onChange={(e) => setNewTenantName(e.target.value)}
                                        disabled={isCreating}
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newTenantName.trim() || isCreating}
                                        className="tenant-selector-create-btn"
                                    >
                                        {isCreating ? (
                                            <>
                                                <i className="fi fi-ts-spinner"></i> Creando...
                                            </>
                                        ) : (
                                            <>
                                                <i className="fi fi-ts-plus"></i> Crear Nueva
                                            </>
                                        )}
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default TenantSelector;
