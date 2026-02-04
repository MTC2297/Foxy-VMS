import React from 'react';
import { formatDateDDMMYYYY } from '../../../lib/dateUtils';

const DewormingList = React.memo(({ deworming, staffMembers, onViewDetails }) => {
    if (!deworming || deworming.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-color-secondary)' }}>
                <p>No hay desparasitaciones registradas aún.</p>
            </div>
        );
    }

    return (
        <div className="deworming-list">
            {deworming.map((item) => (
                <div key={item.id} className="deworming-card foxy-glass" style={{ marginBottom: '1rem', padding: '1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary-color)' }}>
                                {item.product_name || 'Sin nombre'}
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.9rem' }}>
                                {item.active_ingredient && (
                                    <div>
                                        <strong>Principio Activo:</strong> {item.active_ingredient}
                                    </div>
                                )}
                                {item.batch_number && (
                                    <div>
                                        <strong>Lote:</strong> {item.batch_number}
                                    </div>
                                )}
                                {item.administration_date && (
                                    <div>
                                        <strong>Fecha:</strong> {formatDateDDMMYYYY(item.administration_date)}
                                    </div>
                                )}
                                {item.next_due_date && (
                                    <div>
                                        <strong>Próxima:</strong> {formatDateDDMMYYYY(item.next_due_date)}
                                    </div>
                                )}
                                {item.dose && (
                                    <div>
                                        <strong>Dosis:</strong> {item.dose}
                                    </div>
                                )}
                                {item.veterinarian_id && (
                                    <div>
                                        <strong>Veterinario:</strong> {staffMembers.find(s => s.id === item.veterinarian_id)?.name || 'N/A'}
                                    </div>
                                )}
                            </div>
                            {item.notes && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    {item.notes}
                                </div>
                            )}
                        </div>
                        {onViewDetails && (
                            <button
                                className="btn-action-small"
                                onClick={() => onViewDetails(item)}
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

DewormingList.displayName = 'DewormingList';

export default DewormingList;
