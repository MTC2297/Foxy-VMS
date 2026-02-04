import React from 'react';
import { formatDateDDMMYYYY } from '../../../lib/dateUtils';

const SurgeryList = React.memo(({ surgeries, staffMembers, onViewDetails }) => {
    const getProcedureTypeLabel = (type) => {
        const labels = {
            'elective': 'Electivo',
            'emergency': 'Emergencia',
            'diagnostic': 'Diagnóstico',
            'therapeutic': 'Terapéutico',
            'other': 'Otro'
        };
        return labels[type] || 'Procedimiento';
    };

    if (!surgeries || surgeries.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-color-secondary)' }}>
                <p>No hay procedimientos quirúrgicos registrados aún.</p>
            </div>
        );
    }

    return (
        <div className="surgeries-list">
            {surgeries.map((surgery) => (
                <div key={surgery.id} className="surgery-card foxy-glass" style={{ marginBottom: '1rem', padding: '1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary-color)' }}>
                                {surgery.procedure_name || 'Sin nombre'}
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.9rem' }}>
                                <div>
                                    <strong>Tipo:</strong> {getProcedureTypeLabel(surgery.procedure_type)}
                                </div>
                                {surgery.procedure_date && (
                                    <div>
                                        <strong>Fecha:</strong> {formatDateDDMMYYYY(surgery.procedure_date)}
                                    </div>
                                )}
                                {surgery.duration_minutes && (
                                    <div>
                                        <strong>Duración:</strong> {surgery.duration_minutes} min
                                    </div>
                                )}
                                {surgery.surgeon_id && (
                                    <div>
                                        <strong>Cirujano:</strong> {staffMembers.find(s => s.id === surgery.surgeon_id)?.name || 'N/A'}
                                    </div>
                                )}
                            </div>
                            {surgery.notes && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    {surgery.notes}
                                </div>
                            )}
                        </div>
                        {onViewDetails && (
                            <button
                                className="btn-action-small"
                                onClick={() => onViewDetails(surgery)}
                                style={{ marginLeft: '1rem' }}
                            >
                                Ver Detalles
                            </button>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
});

SurgeryList.displayName = 'SurgeryList';

export default SurgeryList;
