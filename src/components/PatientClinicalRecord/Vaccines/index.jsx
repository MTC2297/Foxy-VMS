import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import SavedSessionsBanner from '../../SavedSessionsBanner';
import VaccineForm from './VaccineForm';
import VaccineList from './VaccineList';
import './Vaccines.css';
import '../shared.css';
import { usePatientData } from '../hooks/usePatientData';
import { useCatalogs } from '../hooks/useCatalogs';
import { loadFormData } from '../hooks/useFormAutoSave';
import { logger } from '../../../lib/logger';

const VaccinesTab = React.memo(({ patient, tenantId, staffMembers, onVaccineViewDetails }) => {
    const [isAddingVaccine, setIsAddingVaccine] = useState(false);
    const [savedFormData, setSavedFormData] = useState(null);
    
    const { vaccines, fetchVaccines, setVaccines } = usePatientData(patient, tenantId);
    const { vaccinesCatalog, vaccineOptions, setVaccinesCatalog } = useCatalogs();

    useEffect(() => {
        if (patient?.id) {
            fetchVaccines();
            const saved = loadFormData('vaccine', patient.id);
            if (saved) {
                setSavedFormData(saved);
            }
        }
    }, [patient?.id, fetchVaccines]);

    const handleContinueFromBanner = (data) => {
        logger.debug('Continuando sesión guardada de vacunación:', data);
        setSavedFormData(data);
        setIsAddingVaccine(true);
    };

    const handleVaccineSelect = (selectedValue) => {
        // Esta función será pasada al VaccineForm
        const selectedVaccine = vaccinesCatalog?.find(v => v && v.name === selectedValue);
        if (selectedVaccine) {
            return {
                vaccine_name: selectedVaccine.name,
                vaccine_type: selectedVaccine.vaccine_type || '',
                administration_route: selectedVaccine.administration_route || 'Subcutánea',
            };
        }
        return { vaccine_name: selectedValue };
    };

    const handleSave = async (data) => {
        await fetchVaccines();
        setIsAddingVaccine(false);
        setSavedFormData(null);
    };

    const handleCancel = () => {
        setIsAddingVaccine(false);
        setSavedFormData(null);
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions">
                <h3>Vacunación</h3>
            </div>

            {patient?.id && (
                <SavedSessionsBanner 
                    onContinueSession={handleContinueFromBanner}
                    patientId={patient.id}
                    formType="vaccine"
                    isFormOpen={isAddingVaccine}
                />
            )}

            {isAddingVaccine ? (
                <VaccineForm
                    patient={patient}
                    tenantId={tenantId}
                    staffMembers={staffMembers}
                    vaccinesCatalog={vaccinesCatalog}
                    vaccineOptions={vaccineOptions}
                    onVaccineSelect={handleVaccineSelect}
                    initialData={savedFormData}
                    onSave={handleSave}
                    onCancel={handleCancel}
                />
            ) : (
                <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0 }}><i className="fi fi-ts-box-alt"></i> Vacunas</h3>
                        <button 
                            className="btn-action-icon" 
                            onClick={() => setIsAddingVaccine(true)}
                            title="Registrar Vacuna"
                            style={{
                                background: 'transparent',
                                border: 'none',
                                padding: '0',
                                cursor: 'pointer',
                                transition: 'transform 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="16"></line>
                                <line x1="8" y1="12" x2="16" y2="12"></line>
                            </svg>
                        </button>
                    </div>
                    <VaccineList 
                        vaccines={vaccines} 
                        staffMembers={staffMembers}
                        onViewDetails={onVaccineViewDetails}
                    />
                </>
            )}
        </div>
    );
});

VaccinesTab.displayName = 'VaccinesTab';

export default VaccinesTab;
