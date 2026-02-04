import React, { useState, useEffect } from 'react';
import SavedSessionsBanner from '../../SavedSessionsBanner';
import SurgeryForm from './SurgeryForm';
import SurgeryList from './SurgeryList';
import { usePatientData } from '../hooks/usePatientData';
import './Surgery.css';
import '../shared.css';
import { loadFormData } from '../hooks/useFormAutoSave';

const SurgeryTab = React.memo(({ patient, tenantId, staffMembers, onSurgeryViewDetails }) => {
    const [isAddingSurgery, setIsAddingSurgery] = useState(false);
    const [savedFormData, setSavedFormData] = useState(null);
    
    const { surgeries, fetchSurgeries } = usePatientData(patient, tenantId);

    useEffect(() => {
        if (patient?.id) {
            fetchSurgeries();
            const saved = loadFormData('surgery', patient.id);
            if (saved) {
                setSavedFormData(saved);
            }
        }
    }, [patient?.id, fetchSurgeries]);

    const handleContinueFromBanner = (data) => {
        setSavedFormData(data);
        setIsAddingSurgery(true);
    };

    const handleSave = async (data) => {
        await fetchSurgeries();
        setIsAddingSurgery(false);
        setSavedFormData(null);
    };

    const handleCancel = () => {
        setIsAddingSurgery(false);
        setSavedFormData(null);
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions">
                <h3><i className="fi fi-ts-scissors"></i> Procedimientos Quirúrgicos</h3>
            </div>

            {patient?.id && (
                <SavedSessionsBanner 
                    onContinueSession={handleContinueFromBanner}
                    patientId={patient.id}
                    formType="surgery"
                    isFormOpen={isAddingSurgery}
                />
            )}

            {isAddingSurgery ? (
                <SurgeryForm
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
                        <h3 style={{ margin: 0 }}><i className="fi fi-ts-scissors"></i> Procedimientos Quirúrgicos</h3>
                        <button 
                            className="btn-action-icon" 
                            onClick={() => setIsAddingSurgery(true)}
                            title="Registrar Procedimiento Quirúrgico"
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
                    <SurgeryList 
                        surgeries={surgeries} 
                        staffMembers={staffMembers}
                        onViewDetails={onSurgeryViewDetails}
                    />
                </>
            )}
        </div>
    );
});

SurgeryTab.displayName = 'SurgeryTab';

export default SurgeryTab;
