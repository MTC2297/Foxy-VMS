import React from 'react';
import { formatDateDDMMYYYY } from '../../../lib/dateUtils';

const TestList = React.memo(({ tests, staffMembers, onViewDetails }) => {
    const getTestTypeLabel = (type) => {
        const labels = {
            'hemograma': 'Hemograma Completo',
            'quimica_sanguinea': 'Química Sanguínea',
            'urinálisis': 'Urinálisis',
            'coproparasitoscopico': 'Coproparasitoscópico',
            'radiografia': 'Radiografía',
            'ultrasonido': 'Ultrasonido',
            'serologia': 'Serología',
            'endoscopia': 'Endoscopía',
            'otro': 'Otro Examen'
        };
        return labels[type] || 'Examen Complementario';
    };

    if (!tests || tests.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-color-secondary)' }}>
                <p>No hay exámenes complementarios registrados aún.</p>
            </div>
        );
    }

    return (
        <div className="tests-list">
            {tests.map((test) => (
                <div key={test.id} className="test-card foxy-glass" style={{ marginBottom: '1rem', padding: '1rem', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary-color)' }}>
                                {test.test_name || getTestTypeLabel(test.test_type)}
                            </h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', fontSize: '0.9rem' }}>
                                <div>
                                    <strong>Tipo:</strong> {getTestTypeLabel(test.test_type)}
                                </div>
                                {test.test_date && (
                                    <div>
                                        <strong>Fecha:</strong> {formatDateDDMMYYYY(test.test_date)}
                                    </div>
                                )}
                                {test.laboratory_name && (
                                    <div>
                                        <strong>Laboratorio:</strong> {test.laboratory_name}
                                    </div>
                                )}
                                {test.veterinarian_id && (
                                    <div>
                                        <strong>Veterinario:</strong> {staffMembers.find(s => s.id === test.veterinarian_id)?.name || 'N/A'}
                                    </div>
                                )}
                                {test.status && (
                                    <div>
                                        <strong>Estado:</strong> {test.status === 'completed' ? 'Completado' : test.status}
                                    </div>
                                )}
                            </div>
                            {test.reason && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    <strong>Motivo:</strong> {test.reason}
                                </div>
                            )}
                            {test.results_text && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    <strong>Resultados:</strong> {test.results_text.substring(0, 100)}{test.results_text.length > 100 ? '...' : ''}
                                </div>
                            )}
                            {test.notes && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-color-secondary)' }}>
                                    {test.notes}
                                </div>
                            )}
                        </div>
                        {onViewDetails && (
                            <button
                                className="btn-action-small"
                                onClick={() => onViewDetails(test)}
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

TestList.displayName = 'TestList';

export default TestList;
