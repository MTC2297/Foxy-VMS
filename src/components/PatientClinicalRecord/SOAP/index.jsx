import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { getTenantQuery } from '../../../lib/supabaseClient';
import SavedSessionsBanner from '../../SavedSessionsBanner';
import SOAPForm from './SOAPForm';
import { loadFormData } from '../hooks/useFormAutoSave';
import { logger } from '../../../lib/logger';
import './SOAP.css';

const SOAPTab = React.memo(({ patient, tenantId, onBackToHistory, onNoteSaved }) => {
    const [staffMembers, setStaffMembers] = useState([]);
    const [savedFormData, setSavedFormData] = useState(null);

    useEffect(() => {
        fetchStaff();
        // Cargar datos guardados si existen
        if (patient?.id) {
            const saved = loadFormData('soap', patient.id);
            if (saved) {
                setSavedFormData(saved);
            }
        }
    }, [patient?.id]);

    const fetchStaff = async () => {
        try {
            if (!tenantId) {
                logger.warn('⚠️ No hay tenantId disponible');
                setStaffMembers([]);
                return;
            }
            
            // Usar getTenantQuery para filtrar por tenant_id y role
            let { data, error } = await getTenantQuery('staff', tenantId)
                .select('id, name, role, specialty, status, license_number, license')
                .eq('role', 'Veterinario')
                .order('name');
            
            if (error) {
                // Si falla, intentar sin filtro de role
                const retry = await getTenantQuery('staff', tenantId)
                    .select('id, name, role, specialty, status, license_number, license')
                    .order('name');
                
                if (retry.error) {
                    throw retry.error;
                }
                
                // Filtrar manualmente por role (incluyendo "Veterinario / administrador")
                data = retry.data?.filter(s => {
                    const roleLower = s.role?.toLowerCase();
                    return roleLower === 'veterinario' || 
                           roleLower === 'veterinario / administrador' ||
                           roleLower === 'veterinario/administrador';
                }) || [];
            }
            
            const filteredData = data?.filter(s => {
                if (!s.status) return true;
                const statusLower = s.status.toLowerCase();
                return statusLower === 'activo' || statusLower === 'active';
            }) || data || [];
            
            setStaffMembers(filteredData);
        } catch (error) {
            logger.error('❌ Error cargando veterinarios:', error);
            setStaffMembers([]);
        }
    };

    const handleContinueFromBanner = (data) => {
        setSavedFormData(data);
    };

    const handleNoteSaved = (data) => {
        setSavedFormData(null);
        if (onNoteSaved) {
            onNoteSaved(data);
        }
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3><i className="fi fi-ts-pencil-field"></i> Nueva Evaluación (SOAP)</h3>
                <button 
                    className="btn-secondary" 
                    onClick={onBackToHistory}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5"></path>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Volver al Historial
                </button>
            </div>

            {patient?.id && (
                <SavedSessionsBanner 
                    onContinueSession={handleContinueFromBanner}
                    patientId={patient.id}
                    formType="soap"
                    isFormOpen={true}
                />
            )}

            <SOAPForm
                patient={patient}
                tenantId={tenantId}
                staffMembers={staffMembers}
                initialData={savedFormData}
                onSave={handleNoteSaved}
                onCancel={onBackToHistory}
            />
        </div>
    );
});

SOAPTab.displayName = 'SOAPTab';

export default SOAPTab;
