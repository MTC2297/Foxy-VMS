import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { getTenantQuery } from '../lib/supabaseClient';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import { logger } from '../lib/logger';
import './MedicalHistoryModal.css';

const MedicalHistoryModal = ({ isOpen, onClose, patient, tenantId }) => {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen && patient) {
            fetchHistory();
        }
    }, [isOpen, patient, tenantId]);

    const fetchHistory = async () => {
        try {
            setLoading(true);
            if (!tenantId) {
                setHistory([]);
                return;
            }
            const { data, error } = await getTenantQuery('appointments', tenantId)
                .select('id, date, time, type, status, pet_name, owner_name')
                .eq('pet_name', patient.name)
                .order('date', { ascending: false });

            if (error) throw error;
            setHistory(data || []);
        } catch (error) {
            logger.error('Error fetching history:', error.message);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen || !patient) return null;

    const modalContent = (
        <div className="modal-overlay">
            <div className="modal-content foxy-glass medical-history-modal">
                <div className="modal-header">
                    <div className="patient-header-info">
                        <h2><i className="fi fi-ts-file-medical"></i> Expediente: {patient.name}</h2>
                        <p>{patient.species} - {patient.breed} | Dueño: {patient.owner_name}</p>
                    </div>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <div className="history-body">
                    {loading ? (
                        <div className="loading-state">Consultando archivos de Foxy...</div>
                    ) : history.length > 0 ? (
                        <div className="history-timeline">
                            {history.map(record => (
                                <div key={record.id} className="history-item foxy-glass">
                                    <div className="history-date">
                                        <span className="date">{record.date ? formatDateDDMMYYYY(record.date) : ''}</span>
                                        <span className="time">{record.time}</span>
                                    </div>
                                    <div className="history-content">
                                        <h4>{record.type}</h4>
                                        <p className="status">Estado: <span className={`status-text ${record.status.toLowerCase()}`}>{record.status}</span></p>
                                        {/* Aquí se podrían agregar notas médicas en el futuro */}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-history">
                            <p>No se encontraron visitas previas para esta mascota.</p>
                        </div>
                    )}
                </div>

                <div className="modal-footer">
                    <button className="btn-cancel" onClick={onClose}>Cerrar Expediente</button>
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};

export default MedicalHistoryModal;
