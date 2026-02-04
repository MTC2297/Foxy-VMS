import React, { useState, useEffect } from 'react';
import SavedSessionsBanner from '../../SavedSessionsBanner';
import DewormingForm from './DewormingForm';
import DewormingList from './DewormingList';
import { usePatientData } from '../hooks/usePatientData';
import './Deworming.css';
import '../shared.css';
import { useCatalogs } from '../hooks/useCatalogs';
import { loadFormData } from '../hooks/useFormAutoSave';
import { logger } from '../../../lib/logger';

const DewormingTab = React.memo(({ patient, tenantId, staffMembers, onDewormingViewDetails }) => {
    const [isAddingDeworming, setIsAddingDeworming] = useState(false);
    const [savedFormData, setSavedFormData] = useState(null);
    
    const { deworming, fetchDeworming } = usePatientData(patient, tenantId);
    const { medicationsCatalog, medicationOptions, setMedicationsCatalog } = useCatalogs();

    useEffect(() => {
        if (patient?.id) {
            fetchDeworming();
            const saved = loadFormData('deworming', patient.id);
            if (saved) {
                setSavedFormData(saved);
            }
        }
    }, [patient?.id, fetchDeworming]);

    const handleContinueFromBanner = (data) => {
        logger.debug('Continuando sesión guardada de desparasitación:', data);
        setSavedFormData(data);
        setIsAddingDeworming(true);
    };

    const handleMedicationSelect = (selectedValue) => {
        const selectedMedication = medicationsCatalog?.find(m => m && m.name === selectedValue);
        if (selectedMedication) {
            return {
                product_name: selectedMedication.name,
                active_ingredient: selectedMedication.active_ingredient || '',
                administration_route: selectedMedication.administration_route || 'Oral',
                dose: selectedMedication.typical_dose || ''
            };
        }
        return { product_name: selectedValue };
    };

    const handleSave = async (data) => {
        await fetchDeworming();
        setIsAddingDeworming(false);
        setSavedFormData(null);
    };

    const handleCancel = () => {
        setIsAddingDeworming(false);
        setSavedFormData(null);
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions">
                <h3>Desparasitación</h3>
            </div>

            {patient?.id && (
                <SavedSessionsBanner 
                    onContinueSession={handleContinueFromBanner}
                    patientId={patient.id}
                    formType="deworming"
                    isFormOpen={isAddingDeworming}
                />
            )}

            {isAddingDeworming ? (
                <DewormingForm
                    patient={patient}
                    tenantId={tenantId}
                    staffMembers={staffMembers}
                    medicationsCatalog={medicationsCatalog}
                    medicationOptions={medicationOptions}
                    onMedicationSelect={handleMedicationSelect}
                    initialData={savedFormData}
                    onSave={handleSave}
                    onCancel={handleCancel}
                />
            ) : (
                <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0 }}><i className="fi fi-ts-box-alt"></i> Desparasitaciones</h3>
                        <button 
                            className="btn-action-icon" 
                            onClick={() => setIsAddingDeworming(true)}
                            title="Registrar Desparasitación"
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
                    <DewormingList 
                        deworming={deworming} 
                        staffMembers={staffMembers}
                        onViewDetails={onDewormingViewDetails}
                    />
                </>
            )}
        </div>
    );
});

DewormingTab.displayName = 'DewormingTab';

export default DewormingTab;
