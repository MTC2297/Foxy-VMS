import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { useToast } from '../../../contexts/ToastContext';
import SavedSessionsBanner from '../../SavedSessionsBanner';
import MedicalHistoryForm from './MedicalHistoryForm';
import MedicalHistoryList from './MedicalHistoryList';
import './MedicalHistory.css';
import '../shared.css';
import { usePatientData } from '../hooks/usePatientData';
import { loadFormData } from '../hooks/useFormAutoSave';

const MedicalHistoryTab = React.memo(({ patient, tenantId }) => {
    const { showError } = useToast();
    const [isAddingHistory, setIsAddingHistory] = useState(false);
    const [savedFormData, setSavedFormData] = useState(null);
    
    const { medicalHistory, fetchMedicalHistory, setMedicalHistory } = usePatientData(patient, tenantId);

    useEffect(() => {
        if (patient?.id) {
            fetchMedicalHistory();
            const saved = loadFormData('medical-history', patient.id);
            if (saved) {
                setSavedFormData(saved);
            }
        }
    }, [patient?.id, fetchMedicalHistory]);

    const handleContinueFromBanner = (data) => {
        setSavedFormData(data);
        setIsAddingHistory(true);
    };

    const handleStartNewHistory = () => {
        setSavedFormData(null);
        setIsAddingHistory(true);
    };

    const handleSave = async (data) => {
        setMedicalHistory([data, ...medicalHistory]);
        setIsAddingHistory(false);
        setSavedFormData(null);
    };

    const handleCancel = () => {
        setIsAddingHistory(false);
        setSavedFormData(null);
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Estás seguro de eliminar este antecedente médico?')) {
            try {
                const { error } = await supabase
                    .from('patient_medical_history')
                    .delete()
                    .eq('id', id);

                if (error) throw error;
                
                setMedicalHistory(medicalHistory.filter(item => item.id !== id));
            } catch (error) {
                showError('Error al eliminar antecedente médico: ' + error.message);
            }
        }
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions">
                <h3><i className="fi fi-ts-clipboard-list"></i> Antecedentes Médicos</h3>
            </div>

            {patient?.id && (
                <SavedSessionsBanner 
                    onContinueSession={handleContinueFromBanner}
                    patientId={patient.id}
                    formType="medical-history"
                    isFormOpen={isAddingHistory}
                />
            )}

            {isAddingHistory ? (
                <MedicalHistoryForm
                    patient={patient}
                    tenantId={tenantId}
                    initialData={savedFormData}
                    onSave={handleSave}
                    onCancel={handleCancel}
                />
            ) : (
                <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0 }}><i className="fi fi-ts-clipboard-list"></i> Antecedentes Médicos</h3>
                        <button 
                            className="btn-action-icon" 
                            onClick={handleStartNewHistory}
                            title="Agregar Antecedente"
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
                    <MedicalHistoryList 
                        medicalHistory={medicalHistory}
                        onDelete={handleDelete}
                    />
                </>
            )}
        </div>
    );
});

MedicalHistoryTab.displayName = 'MedicalHistoryTab';

export default MedicalHistoryTab;
