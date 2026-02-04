import React, { useState, useEffect } from 'react';
import SavedSessionsBanner from '../../SavedSessionsBanner';
import ConsentForm from './ConsentForm';
import ConsentList from './ConsentList';
import { usePatientData } from '../hooks/usePatientData';
import './Consents.css';
import '../shared.css';
import { loadFormData } from '../hooks/useFormAutoSave';

const ConsentsTab = React.memo(({ patient, tenantId, staffMembers, onConsentViewDetails }) => {
    const [isAddingConsent, setIsAddingConsent] = useState(false);
    const [savedFormData, setSavedFormData] = useState(null);
    
    const { consents, fetchConsents } = usePatientData(patient, tenantId);

    useEffect(() => {
        if (patient?.id) {
            fetchConsents();
            const saved = loadFormData('consent', patient.id);
            if (saved) {
                setSavedFormData(saved);
            }
        }
    }, [patient?.id, fetchConsents]);

    const handleContinueFromBanner = (data) => {
        setSavedFormData(data);
        setIsAddingConsent(true);
    };

    const handleSave = async (data) => {
        await fetchConsents();
        setIsAddingConsent(false);
        setSavedFormData(null);
    };

    const handleCancel = () => {
        setIsAddingConsent(false);
        setSavedFormData(null);
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions">
                <h3><i className="fi fi-ts-file-contract"></i> Consentimientos Informados</h3>
            </div>

            {patient?.id && (
                <SavedSessionsBanner 
                    onContinueSession={handleContinueFromBanner}
                    patientId={patient.id}
                    formType="consent"
                    isFormOpen={isAddingConsent}
                />
            )}

            {isAddingConsent ? (
                <ConsentForm
                    patient={patient}
                    tenantId={tenantId}
                    staffMembers={staffMembers}
                    initialData={savedFormData}
                    onSave={handleSave}
                    onCancel={handleCancel}
                />
            ) : (
                <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0 }}><i className="fi fi-ts-file-contract"></i> Consentimientos Informados</h3>
                        <button 
                            className="btn-action-icon" 
                            onClick={() => setIsAddingConsent(true)}
                            title="Nuevo Consentimiento Informado"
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
                    <ConsentList 
                        consents={consents} 
                        staffMembers={staffMembers}
                        onViewDetails={onConsentViewDetails}
                    />
                </>
            )}
        </div>
    );
});

ConsentsTab.displayName = 'ConsentsTab';

export default ConsentsTab;
