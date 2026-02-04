import React from 'react';
import { formatDateDDMMYYYY } from '../../../lib/dateUtils';

const VaccineList = React.memo(({ vaccines, staffMembers, onViewDetails }) => {
    if (!vaccines || vaccines.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-color-secondary)' }}>
                <p>No hay vacunas registradas aún.</p>
            </div>
        );
    }

    return (
        <div className="vaccines-list">
            {vaccines.map((vaccine) => (
                <div key={vaccine.id} className="vaccine-card foxy-glass" style={{ marginBottom: '1rem', padding: '1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary-color)' }}>
                                {vaccine.vaccine_name || 'Sin nombre'}
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.9rem' }}>
                                {vaccine.vaccine_type && (
                                    <div>
                                        <strong>Tipo:</strong> {vaccine.vaccine_type}
                                    </div>
                                )}
                                {vaccine.batch_number && (
                                    <div>
                                        <strong>Lote:</strong> {vaccine.batch_number}
                                    </div>
                                )}
                                {vaccine.administration_date && (
                                    <div>
                                        <strong>Fecha:</strong> {formatDateDDMMYYYY(vaccine.administration_date)}
                                    </div>
                                )}
                                {vaccine.next_due_date && (
                                    <div>
                                        <strong>Próxima:</strong> {formatDateDDMMYYYY(vaccine.next_due_date)}
                                    </div>
                                )}
                                {vaccine.veterinarian_id && (
                                    <div>
                                        <strong>Veterinario:</strong> {staffMembers.find(s => s.id === vaccine.veterinarian_id)?.name || 'N/A'}
                                    </div>
                                )}
                            </div>
                            {vaccine.notes && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    {vaccine.notes}
                                </div>
                            )}
                        </div>
                        {onViewDetails && (
                            <button
                                className="btn-action-small"
                                onClick={() => onViewDetails(vaccine)}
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

VaccineList.displayName = 'VaccineList';

export default VaccineList;
