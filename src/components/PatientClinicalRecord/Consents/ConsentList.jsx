import React from 'react';
import { formatDateDDMMYYYY } from '../../../lib/dateUtils';

const ConsentList = React.memo(({ consents, staffMembers, onViewDetails }) => {
    const getConsentTypeLabel = (type) => {
        const labels = {
            'surgery': 'Cirugía',
            'anesthesia': 'Anestesia',
            'euthanasia': 'Eutanasia',
            'risky_procedure': 'Procedimiento de Riesgo',
            'other': 'Otro'
        };
        return labels[type] || 'Consentimiento';
    };

    if (!consents || consents.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-color-secondary)' }}>
                <p>No hay consentimientos informados registrados aún.</p>
            </div>
        );
    }

    return (
        <div className="consents-list">
            {consents.map((consent) => (
                <div key={consent.id} className="consent-card foxy-glass" style={{ marginBottom: '1rem', padding: '1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary-color)' }}>
                                {consent.procedure_name || 'Sin nombre'}
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.9rem' }}>
                                <div>
                                    <strong>Tipo:</strong> {getConsentTypeLabel(consent.consent_type)}
                                </div>
                                {consent.consent_date && (
                                    <div>
                                        <strong>Fecha:</strong> {formatDateDDMMYYYY(consent.consent_date)}
                                    </div>
                                )}
                                {consent.owner_name && (
                                    <div>
                                        <strong>Propietario:</strong> {consent.owner_name}
                                    </div>
                                )}
                                {consent.veterinarian_id && (
                                    <div>
                                        <strong>Veterinario:</strong> {staffMembers.find(s => s.id === consent.veterinarian_id)?.name || 'N/A'}
                                    </div>
                                )}
                            </div>
                            {consent.procedure_description && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    <strong>Descripción:</strong> {consent.procedure_description.substring(0, 150)}{consent.procedure_description.length > 150 ? '...' : ''}
                                </div>
                            )}
                            {consent.notes && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    {consent.notes}
                                </div>
                            )}
                        </div>
                        {onViewDetails && (
                            <button
                                className="btn-action-small"
                                onClick={() => onViewDetails(consent)}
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

ConsentList.displayName = 'ConsentList';

export default ConsentList;
