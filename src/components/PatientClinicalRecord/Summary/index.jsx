import React, { useState } from 'react';
import ExpedienteCard from './ExpedienteCard';

const SummaryTab = React.memo(({
    patient,
    vaccines = [],
    deworming = [],
    laboratoryTests = [],
    surgicalProcedures = [],
    history = []
}) => {
    const [vitals, setVitals] = useState({
        weight: '12.5',
        temp: '38.2',
        heart_rate: '85'
    });
    const [isEditingVitals, setIsEditingVitals] = useState(false);
    
    const [medicalAlerts, setMedicalAlerts] = useState([
        'Alérgico a la Penicilina',
        'Cirugía de cadera previa (2023)'
    ]);
    const [isEditingAlerts, setIsEditingAlerts] = useState(false);
    const [newAlert, setNewAlert] = useState('');
    const [editingAlertIndex, setEditingAlertIndex] = useState(null);
    const [editingAlertText, setEditingAlertText] = useState('');

    const handleAddAlert = (e) => {
        e.preventDefault();
        if (newAlert.trim()) {
            setMedicalAlerts([...medicalAlerts, newAlert.trim()]);
            setNewAlert('');
        }
    };

    const startEditingAlert = (index) => {
        setEditingAlertIndex(index);
        setEditingAlertText(medicalAlerts[index]);
    };

    const saveEditedAlert = (e) => {
        e.preventDefault();
        if (editingAlertText.trim() && editingAlertIndex !== null) {
            const updatedAlerts = [...medicalAlerts];
            updatedAlerts[editingAlertIndex] = editingAlertText.trim();
            setMedicalAlerts(updatedAlerts);
            setEditingAlertIndex(null);
            setEditingAlertText('');
        }
    };

    const cancelEditingAlert = () => {
        setEditingAlertIndex(null);
        setEditingAlertText('');
    };

    const removeAlert = (index) => {
        setMedicalAlerts(medicalAlerts.filter((_, i) => i !== index));
        if (editingAlertIndex === index) {
            cancelEditingAlert();
        }
    };

    return (
        <div className="tab-pane fadeIn">
            <div className="section-header-actions">
                <h3><i className="fi fi-ts-heart-rate"></i> Resumen de Salud</h3>
                <button
                    className={`btn-action-small ${isEditingVitals ? 'btn-save' : ''}`}
                    onClick={() => setIsEditingVitals(!isEditingVitals)}
                >
                    {isEditingVitals ? <><i className='fi fi-ts-check'></i> Guardar</> : <><i className='fi fi-ts-pencil-field'></i> Actualizar Vitals</>}
                </button>
            </div>

            <div className="vital-stats-grid">
                <div className="stat-card foxy-glass">
                    <span className="label"><i className="fi fi-ts-scale"></i> Último Peso (kg)</span>
                    {isEditingVitals ? (
                        <div className="custom-number-input">
                            <input
                                type="text"
                                className="number-input-field"
                                value={vitals.weight}
                                onChange={(e) => {
                                    const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? vitals.weight : e.target.value);
                                    setVitals({ ...vitals, weight: val });
                                }}
                            />
                            <div className="number-input-buttons">
                                <button
                                    type="button"
                                    className="number-btn number-btn-up"
                                    onClick={() => setVitals({ ...vitals, weight: String((Number(vitals.weight) || 0) + 0.1) })}
                                    title="Aumentar"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="18 15 12 9 6 15"></polyline>
                                    </svg>
                                </button>
                                <button
                                    type="button"
                                    className="number-btn number-btn-down"
                                    onClick={() => setVitals({ ...vitals, weight: String(Math.max(0, (Number(vitals.weight) || 0) - 0.1)) })}
                                    title="Disminuir"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="6 9 12 15 18 9"></polyline>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <span className="value">{vitals.weight} kg</span>
                            <span className="trend positive">↑ 0.5kg</span>
                        </>
                    )}
                </div>
                <div className="stat-card foxy-glass">
                    <span className="label"><i className="fi fi-ts-thermometer-half"></i> Temperatura (°C)</span>
                    {isEditingVitals ? (
                        <input
                            type="number"
                            className="vital-input"
                            value={vitals.temp}
                            onChange={(e) => setVitals({ ...vitals, temp: e.target.value })}
                        />
                    ) : (
                        <>
                            <span className="value">{vitals.temp} °C</span>
                            <span className="status normal">Normal</span>
                        </>
                    )}
                </div>
                <div className="stat-card foxy-glass">
                    <span className="label"><i className="fi fi-ts-heart-pulse"></i> Frec. Cardiaca (bpm)</span>
                    {isEditingVitals ? (
                        <div className="custom-number-input">
                            <input
                                type="text"
                                className="number-input-field"
                                value={vitals.heart_rate}
                                onChange={(e) => {
                                    const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? vitals.heart_rate : e.target.value);
                                    setVitals({ ...vitals, heart_rate: val });
                                }}
                            />
                            <div className="number-input-buttons">
                                <button
                                    type="button"
                                    className="number-btn number-btn-up"
                                    onClick={() => setVitals({ ...vitals, heart_rate: String((Number(vitals.heart_rate) || 0) + 1) })}
                                    title="Aumentar"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="18 15 12 9 6 15"></polyline>
                                    </svg>
                                </button>
                                <button
                                    type="button"
                                    className="number-btn number-btn-down"
                                    onClick={() => setVitals({ ...vitals, heart_rate: String(Math.max(0, (Number(vitals.heart_rate) || 0) - 1)) })}
                                    title="Disminuir"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="6 9 12 15 18 9"></polyline>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <span className="value">{vitals.heart_rate} bpm</span>
                            <span className="status normal">Normal</span>
                        </>
                    )}
                </div>
            </div>

            <div className={`clinical-alerts foxy-glass ${isEditingAlerts ? 'editing' : ''}`}>
                <div className="alerts-header">
                    <h3><i className="fi fi-ts-exclamation"></i> Alertas Médicas Rápidas</h3>
                    <div className="alerts-actions">
                        <button
                            className={`btn-alert-edit ${isEditingAlerts ? 'active' : ''}`}
                            onClick={() => setIsEditingAlerts(!isEditingAlerts)}
                            title={isEditingAlerts ? 'Guardar' : 'Editar Alertas'}
                        >
                            {isEditingAlerts ? (
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12"></polyline>
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                </svg>
                            )}
                        </button>
                    </div>
                </div>

                {isEditingAlerts ? (
                    <div className="alerts-editor-container">
                        <form className="add-alert-form" onSubmit={handleAddAlert}>
                            <input
                                type="text"
                                placeholder="Nueva alergia o condición..."
                                value={newAlert}
                                onChange={(e) => setNewAlert(e.target.value)}
                            />
                            <button type="submit" className="btn-add-alert-icon" title="Agregar">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                </svg>
                            </button>
                        </form>
                        <ul className="editable-alerts-list">
                            {medicalAlerts.map((alert, index) => (
                                <li key={index}>
                                    {editingAlertIndex === index ? (
                                        <form className="edit-alert-form" onSubmit={saveEditedAlert}>
                                            <input
                                                type="text"
                                                value={editingAlertText}
                                                onChange={(e) => setEditingAlertText(e.target.value)}
                                                autoFocus
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Escape') {
                                                        cancelEditingAlert();
                                                    }
                                                }}
                                            />
                                            <div className="edit-alert-buttons">
                                                <button type="submit" className="btn-save-edit-alert" title="Guardar">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="20 6 9 17 4 12"></polyline>
                                                    </svg>
                                                </button>
                                                <button type="button" className="btn-cancel-edit-alert" onClick={cancelEditingAlert} title="Cancelar">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <line x1="18" y1="6" x2="6" y2="18"></line>
                                                        <line x1="6" y1="6" x2="18" y2="18"></line>
                                                    </svg>
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                        <>
                                            <span>{alert}</span>
                                            <div className="alert-actions">
                                                <button className="btn-edit-alert" onClick={() => startEditingAlert(index)} title="Editar">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                    </svg>
                                                </button>
                                                <button className="btn-delete-alert" onClick={() => removeAlert(index)} title="Eliminar">
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                                        <polyline points="3 6 5 6 21 6"></polyline>
                                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                        <line x1="10" y1="11" x2="10" y2="17"></line>
                                                        <line x1="14" y1="11" x2="14" y2="17"></line>
                                                    </svg>
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <ul>
                        {medicalAlerts.map((alert, index) => (
                            <li key={index}>{alert}</li>
                        ))}
                        {medicalAlerts.length === 0 && <li className="empty-alert">Sin alertas registradas</li>}
                    </ul>
                )}
            </div>

            <ExpedienteCard
                patient={patient}
                vaccines={vaccines}
                deworming={deworming}
                laboratoryTests={laboratoryTests}
                surgicalProcedures={surgicalProcedures}
                history={history}
            />
        </div>
    );
});

SummaryTab.displayName = 'SummaryTab';

export default SummaryTab;
