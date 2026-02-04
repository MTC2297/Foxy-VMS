import React from 'react';
import { formatDateDDMMYYYY } from '../../../lib/dateUtils';

const MedicalHistoryList = React.memo(({ medicalHistory, onDelete }) => {
    const typeLabels = {
        previous_illness: 'Enfermedad Previa',
        surgery: 'Cirugía',
        current_medication: 'Medicación Actual',
        adverse_reaction: 'Reacción Adversa',
        allergy: 'Alergia',
        other: 'Otro'
    };

    if (!medicalHistory || medicalHistory.length === 0) {
        return (
            <div className="empty-history-state foxy-glass">
                <div className="empty-icon"><i className="fi fi-ts-clipboard-list"></i></div>
                <p>No hay antecedentes médicos registrados.</p>
            </div>
        );
    }

    return (
        <div className="clinical-timeline">
            {medicalHistory.map(history => {
                let displayType = typeLabels[history.history_type] || history.history_type;
                let displayNotes = history.notes || '';
                
                if (history.history_type === 'other' && history.notes) {
                    const customTypeMatch = history.notes.match(/\[Tipo personalizado: ([^\]]+)\]/);
                    if (customTypeMatch) {
                        displayType = `Otro: ${customTypeMatch[1]}`;
                        displayNotes = history.notes.replace(/\[Tipo personalizado: [^\]]+\]\s*\n?\n?/, '').trim();
                    }
                }
                
                return (
                    <div key={history.id} className="timeline-event foxy-glass">
                        <div className="event-date">
                            <span>{history.date_occurred ? formatDateDDMMYYYY(history.date_occurred) : 'Sin fecha'}</span>
                            <span className="event-type">{displayType}</span>
                        </div>
                        <div className="event-details">
                            <div className="history-info">
                                <strong>{history.description}</strong>
                                {history.medication_name && (
                                    <p><strong>Medicamento:</strong> {history.medication_name}</p>
                                )}
                                {history.medication_dose && (
                                    <p><strong>Dosis:</strong> {history.medication_dose}</p>
                                )}
                                {history.medication_frequency && (
                                    <p><strong>Frecuencia:</strong> {history.medication_frequency}</p>
                                )}
                                {history.adverse_reaction_details && (
                                    <p><strong>Reacción:</strong> {history.adverse_reaction_details}</p>
                                )}
                                {displayNotes && <p className="notes-small">{displayNotes}</p>}
                            </div>
                        </div>
                        {onDelete && (
                            <div className="event-actions">
                                <button
                                    className="btn-delete-event"
                                    onClick={() => onDelete(history.id)}
                                    title="Eliminar antecedente médico"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
});

MedicalHistoryList.displayName = 'MedicalHistoryList';

export default MedicalHistoryList;
