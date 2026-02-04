import React, { useState, useEffect, useMemo } from 'react';
import { List } from 'react-window';
import { supabase } from '../lib/supabaseClient';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { getTenantQuery, deleteWithTenant } from '../lib/supabaseClient';
import { cacheGet, cacheSet, isOnline } from '../lib/offlineCache';
import { useDebounce } from '../hooks/useDebounce';
import AddPatientModal from './AddPatientModal';
import PatientClinicalRecord from './PatientClinicalRecord';
import NotificationManagement from './NotificationManagement';
import FoxySelect from './ui/FoxySelect';
import { logger } from '../lib/logger';
import './Patients.css';

const Patients = () => {
    const { tenantId } = useTenant();
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const [loading, setLoading] = useState(true);
    const [patients, setPatients] = useState([]);
    const [ownersMap, setOwnersMap] = useState({});
    const [ownersFullDataMap, setOwnersFullDataMap] = useState({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPatient, setEditingPatient] = useState(null);
    const [viewType, setViewType] = useState('list'); // 'grid', 'list', 'icons'
    const [currentPageList, setCurrentPageList] = useState(1);
    const [currentPageGrid, setCurrentPageGrid] = useState(1);
    const [currentPageIcons, setCurrentPageIcons] = useState(1);
    const itemsPerPage = 10;

    const [isClinicalRecordOpen, setIsClinicalRecordOpen] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [initialFormTab, setInitialFormTab] = useState(null);
    const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

    useEffect(() => {
        if (tenantId) {
            fetchPatients();
        }
    }, [tenantId]);

    const handleEdit = (patient) => {
        setEditingPatient(patient);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingPatient(null);
    };

    const handleViewClinicalRecord = (patient) => {
        setSelectedPatient(patient);
        setIsClinicalRecordOpen(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Estás seguro de que deseas eliminar este paciente? Esta acción no se puede deshacer.')) {
            try {
                const { error } = await deleteWithTenant('patients', id, tenantId);

                if (error) throw error;
                fetchPatients();
            } catch (error) {
                showError('Error al eliminar paciente: ' + error.message);
            }
        }
    };

    const fetchPatients = async () => {
        if (!tenantId) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            
            // Optimización: Cargar pacientes y dueños en paralelo
            const [patientsResult, ownersResult] = await Promise.allSettled([
                getTenantQuery('patients', tenantId)
                    .select('id, name, species, breed, owner_name, owner_id, status, last_visit, medical_record_number, photo_url, created_at')
                    .order('name', { ascending: true }),
                
                getTenantQuery('owners', tenantId)
                    .select('id, name, email, phone, address, cedula, province')
            ]);

            // Procesar pacientes
            if (patientsResult.status === 'fulfilled') {
                const { data, error } = patientsResult.value;
                if (error) throw error;
                setPatients(data || []);
                await cacheSet('patients:list', data || []);
            }

            // Procesar dueños
            if (ownersResult.status === 'fulfilled') {
                const { data: ownersData, error: ownersError } = ownersResult.value;
                if (ownersError) {
                    logger.warn('No se pudieron cargar dueños:', ownersError.message);
                } else if (ownersData) {
                    const map = {};
                    const fullDataMap = {};
                    ownersData.forEach((o) => {
                        map[o.id] = o.name;
                        fullDataMap[o.id] = {
                            name: o.name,
                            email: o.email || null,
                            phone: o.phone || null,
                            address: o.address || null,
                            cedula: o.cedula || null,
                            province: o.province || null
                        };
                    });
                    setOwnersMap(map);
                    setOwnersFullDataMap(fullDataMap);
                    await cacheSet('owners:map', map);
                }
            }
        } catch (error) {
            logger.error('Error cargando pacientes:', error.message);
            if (!isOnline()) {
                const cachedPatients = await cacheGet('patients:list');
                const cachedOwners = await cacheGet('owners:map');
                if (cachedPatients) setPatients(cachedPatients);
                if (cachedOwners) setOwnersMap(cachedOwners);
            }
        } finally {
            setLoading(false);
        }
    };

    // Memoizar función para evitar recreación
    const getOwnerDisplay = React.useCallback((patient) => 
        ownersMap[patient.owner_id] || patient.owner_name || '—',
        [ownersMap]
    );

    // Memoizar filtrado para evitar recálculos innecesarios (usando debouncedSearchTerm)
    const filteredPatients = useMemo(() => 
        patients.filter(p => {
            const ownerDisplay = getOwnerDisplay(p);
            return p.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
                (ownerDisplay && ownerDisplay.toLowerCase().includes(debouncedSearchTerm.toLowerCase()));
        }),
        [patients, debouncedSearchTerm, getOwnerDisplay]
    );

    // Paginación
    const totalPagesList = Math.ceil(filteredPatients.length / itemsPerPage);
    const totalPagesGrid = Math.ceil(filteredPatients.length / itemsPerPage);
    const totalPagesIcons = Math.ceil(filteredPatients.length / itemsPerPage);

    const paginatedPatientsList = filteredPatients.slice(
        (currentPageList - 1) * itemsPerPage,
        currentPageList * itemsPerPage
    );

    const paginatedPatientsGrid = filteredPatients.slice(
        (currentPageGrid - 1) * itemsPerPage,
        currentPageGrid * itemsPerPage
    );

    const paginatedPatientsIcons = filteredPatients.slice(
        (currentPageIcons - 1) * itemsPerPage,
        currentPageIcons * itemsPerPage
    );

    // Resetear página cuando cambia la vista
    const handleViewTypeChange = (newViewType) => {
        setViewType(newViewType);
        setCurrentPageList(1);
        setCurrentPageGrid(1);
        setCurrentPageIcons(1);
    };

    const renderPatientCard = (patient) => (
        <div key={patient.id} className="patient-card foxy-glass">
            <button
                className="delete-btn-corner"
                onClick={() => handleDelete(patient.id)}
                title="Eliminar paciente"
            >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
            </button>
            <div className="patient-avatar">
                {patient.photo_url ? (
                    <img src={patient.photo_url} alt={patient.name} className="avatar-img" loading="lazy" />
                ) : (
                    <i className={`fi ${patient.species === 'Gato' ? 'fi-ts-cat' : 'fi-ts-dog'}`}></i>
                )}
            </div>
            <div className="patient-details">
                <h3>{patient.name}</h3>
                <p className="species">{patient.species} - {patient.breed}</p>
                {patient.chip_number && (
                    <div className="chip-info" style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '0.25rem' }}>
                        <i className="fi fi-ts-signal-alt"></i> Chip: {patient.chip_number}
                    </div>
                )}
                <div className="owner-info">
                    <i className="fi fi-ts-user"></i> {getOwnerDisplay(patient)}
                    {patient.owner_id && ownersFullDataMap[patient.owner_id] && (
                        <div className="owner-contact" style={{ marginTop: '0.5rem', fontSize: '0.85rem', opacity: 0.8 }}>
                            {ownersFullDataMap[patient.owner_id].email && (
                                <div><i className="fi fi-ts-envelope"></i> {ownersFullDataMap[patient.owner_id].email}</div>
                            )}
                            {ownersFullDataMap[patient.owner_id].phone && (
                                <div><i className="fi fi-ts-phone"></i> {ownersFullDataMap[patient.owner_id].phone}</div>
                            )}
                        </div>
                    )}
                </div>
                <div className="visit-info">
                    <i className="fi fi-ts-calendar-clock"></i> Última visita: {patient.last_visit || 'Sin visitar'}
                </div>
                <div className={`status-tag ${patient.status ? patient.status.toLowerCase().replace(' ', '-') : ''}`}>
                    {patient.status}
                </div>
            </div>
            <div className="patient-actions">
                <button
                    className="view-btn"
                    onClick={() => handleViewClinicalRecord(patient)}
                >
                    <i className="fi fi-ts-file-medical"></i> Ver Expediente
                </button>
                <button
                    className="edit-btn"
                    onClick={() => handleEdit(patient)}
                >
                    <i className="fi fi-ts-pencil-field"></i> Editar
                </button>
            </div>
        </div>
    );

    const renderPatientList = (patient) => (
        <tr key={patient.id} className="patient-list-row">
            <td>
                <div className="list-avatar">
                    {patient.photo_url ? (
                        <img src={patient.photo_url} alt={patient.name} className="avatar-img" loading="lazy" />
                    ) : (
                        <i className={`fi ${patient.species === 'Gato' ? 'fi-ts-cat' : 'fi-ts-dog'}`}></i>
                    )}
                </div>
            </td>
            <td>
                <div>
                    <strong>{patient.name}</strong>
                    <span className="list-species">{patient.species} - {patient.breed}</span>
                </div>
            </td>
            <td>{getOwnerDisplay(patient)}</td>
            <td>{patient.last_visit || 'Sin visitar'}</td>
            <td>
                <span className={`status-tag ${patient.status ? patient.status.toLowerCase().replace(' ', '-') : ''}`}>
                    {patient.status}
                </span>
            </td>
            <td>
                <div className="list-actions">
                    <button
                        className="list-action-btn"
                        onClick={() => handleViewClinicalRecord(patient)}
                        title="Ver Expediente"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                    </button>
                    <button
                        className="list-action-btn"
                        onClick={() => handleEdit(patient)}
                        title="Editar"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button
                        className="list-action-btn delete"
                        onClick={() => handleDelete(patient.id)}
                        title="Eliminar"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </div>
            </td>
        </tr>
    );

    // Componente de fila virtualizada para la tabla (solo desktop)
    // Usa la nueva API de react-window v2
    const VirtualizedTableRow = React.memo(({ index, style, patients, getOwnerDisplay, handleViewClinicalRecord, handleEdit, handleDelete }) => {
        const patient = patients[index];
        
        if (!patient) return null;
        
        return (
            <div style={style} className="virtualized-row-wrapper">
                <table className="patients-table" style={{ width: '100%', tableLayout: 'fixed' }}>
                    <tbody>
                        <tr className="patient-list-row">
                            <td style={{ width: '60px' }}>
                                <div className="list-avatar">
                                    {patient.photo_url ? (
                                        <img src={patient.photo_url} alt={patient.name} className="avatar-img" loading="lazy" />
                                    ) : (
                                        <i className={`fi ${patient.species === 'Gato' ? 'fi-ts-cat' : 'fi-ts-dog'}`}></i>
                                    )}
                                </div>
                            </td>
                            <td style={{ width: '25%' }}>
                                <div>
                                    <strong>{patient.name}</strong>
                                    <span className="list-species">{patient.species} - {patient.breed}</span>
                                </div>
                            </td>
                            <td style={{ width: '20%' }}>{getOwnerDisplay(patient)}</td>
                            <td style={{ width: '15%' }}>{patient.last_visit || 'Sin visitar'}</td>
                            <td style={{ width: '15%' }}>
                                <span className={`status-tag ${patient.status ? patient.status.toLowerCase().replace(' ', '-') : ''}`}>
                                    {patient.status}
                                </span>
                            </td>
                            <td style={{ width: '15%' }}>
                                <div className="list-actions">
                                    <button
                                        className="list-action-btn"
                                        onClick={() => handleViewClinicalRecord(patient)}
                                        title="Ver Expediente"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                            <polyline points="14 2 14 8 20 8"></polyline>
                                            <line x1="16" y1="13" x2="8" y2="13"></line>
                                            <line x1="16" y1="17" x2="8" y2="17"></line>
                                            <polyline points="10 9 9 9 8 9"></polyline>
                                        </svg>
                                    </button>
                                    <button
                                        className="list-action-btn"
                                        onClick={() => handleEdit(patient)}
                                        title="Editar"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                        </svg>
                                    </button>
                                    <button
                                        className="list-action-btn delete"
                                        onClick={() => handleDelete(patient.id)}
                                        title="Eliminar"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6"></polyline>
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                            <line x1="10" y1="11" x2="10" y2="17"></line>
                                            <line x1="14" y1="11" x2="14" y2="17"></line>
                                        </svg>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        );
    });

    const renderPatientIcon = (patient) => (
        <div key={patient.id} className="patient-icon-item foxy-glass">
            <button
                className="delete-btn-corner"
                onClick={() => handleDelete(patient.id)}
                title="Eliminar paciente"
            >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
            </button>
            <div 
                className="icon-avatar"
                onClick={() => handleViewClinicalRecord(patient)}
            >
                {patient.photo_url ? (
                    <img src={patient.photo_url} alt={patient.name} className="avatar-img" loading="lazy" />
                ) : (
                    <i className={`fi ${patient.species === 'Gato' ? 'fi-ts-cat' : 'fi-ts-dog'}`}></i>
                )}
            </div>
            <div className="icon-info">
                <h4>{patient.name}</h4>
                <span className="icon-owner">{getOwnerDisplay(patient)}</span>
            </div>
            <div className="icon-actions">
                <button
                    className="icon-action-btn"
                    onClick={() => handleEdit(patient)}
                    title="Editar"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                </button>
                <button
                    className="icon-action-btn delete"
                    onClick={() => handleDelete(patient.id)}
                    title="Eliminar"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                </button>
            </div>
        </div>
    );

    const renderView = () => {
        if (filteredPatients.length === 0) {
            return <div className="empty-state foxy-glass"><i className="fi fi-ts-paw empty-icon-big"></i><p>No hay pacientes registrados aún.</p></div>;
        }

        if (viewType === 'grid') {
            return (
                <>
                    <div className="patients-grid">
                        {paginatedPatientsGrid.map(patient => renderPatientCard(patient))}
                    </div>
                    {filteredPatients.length > itemsPerPage && (
                        <PaginationControls
                            currentPage={currentPageGrid}
                            totalPages={totalPagesGrid}
                            onPageChange={setCurrentPageGrid}
                        />
                    )}
                </>
            );
        }

        if (viewType === 'list') {
            // Usar virtualización solo si hay muchos elementos (más de 50) en desktop
            const useVirtualization = filteredPatients.length > 50 && window.innerWidth > 768;
            
            return (
                <>
                    <div className="patients-list-container foxy-glass">
                        {useVirtualization ? (
                            // Vista virtualizada para listas grandes en desktop
                            <div className="virtualized-table-wrapper">
                                <table className="patients-table desktop-table">
                                    <thead>
                                        <tr>
                                            <th></th>
                                            <th>Paciente</th>
                                            <th>Dueño</th>
                                            <th>Última Visita</th>
                                            <th>Estado</th>
                                            <th>Acciones</th>
                                        </tr>
                                    </thead>
                                </table>
                                <div className="virtualized-table-body" style={{ height: '600px' }}>
                                    <List
                                        rowCount={filteredPatients.length}
                                        rowHeight={80}
                                        rowComponent={VirtualizedTableRow}
                                        rowProps={{
                                            patients: filteredPatients,
                                            getOwnerDisplay,
                                            handleViewClinicalRecord,
                                            handleEdit,
                                            handleDelete
                                        }}
                                    />
                                </div>
                            </div>
                        ) : (
                            // Vista normal con paginación para listas pequeñas/medianas
                            <table className="patients-table desktop-table">
                                <thead>
                                    <tr>
                                        <th></th>
                                        <th>Paciente</th>
                                        <th>Dueño</th>
                                        <th>Última Visita</th>
                                        <th>Estado</th>
                                        <th>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedPatientsList.map(patient => renderPatientList(patient))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Vista de cards para móvil */}
                    <div className="patients-cards mobile-cards">
                        {paginatedPatientsList.length > 0 ? (
                            paginatedPatientsList.map(patient => (
                                <div key={patient.id} className="patient-card foxy-glass">
                                    <div className="patient-card-header">
                                        <div className="patient-card-avatar">
                                            {patient.photo_url ? (
                                                <img src={patient.photo_url} alt={patient.name} className="avatar-img" loading="lazy" />
                                            ) : (
                                                <i className={`fi ${patient.species === 'Gato' ? 'fi-ts-cat' : 'fi-ts-dog'}`}></i>
                                            )}
                                        </div>
                                        <div className="patient-card-title">
                                            <h3>{patient.name}</h3>
                                            <span className="patient-card-species">{patient.species} - {patient.breed}</span>
                                        </div>
                                        <span className={`status-tag ${patient.status ? patient.status.toLowerCase().replace(' ', '-') : ''}`}>
                                            {patient.status}
                                        </span>
                                    </div>
                                    <div className="patient-card-body">
                                        <div className="patient-info-row">
                                            <span className="info-label">Dueño:</span>
                                            <span className="info-value">{getOwnerDisplay(patient)}</span>
                                        </div>
                                        <div className="patient-info-row">
                                            <span className="info-label">Última Visita:</span>
                                            <span className="info-value">{patient.last_visit || 'Sin visitar'}</span>
                                        </div>
                                    </div>
                                    <div className="patient-card-actions">
                                        <button
                                            className="card-action-btn"
                                            onClick={() => handleViewClinicalRecord(patient)}
                                            title="Ver Expediente"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                                <polyline points="14 2 14 8 20 8"></polyline>
                                                <line x1="16" y1="13" x2="8" y2="13"></line>
                                                <line x1="16" y1="17" x2="8" y2="17"></line>
                                                <polyline points="10 9 9 9 8 9"></polyline>
                                            </svg>
                                        </button>
                                        <button
                                            className="card-action-btn"
                                            onClick={() => handleEdit(patient)}
                                            title="Editar"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                            </svg>
                                        </button>
                                        <button
                                            className="card-action-btn delete"
                                            onClick={() => handleDelete(patient.id)}
                                            title="Eliminar"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="empty-state foxy-glass">
                                <i className="fi fi-ts-paw empty-icon-big"></i>
                                <p>No hay pacientes registrados aún.</p>
                            </div>
                        )}
                    </div>

                    {filteredPatients.length > itemsPerPage && (
                        <PaginationControls
                            currentPage={currentPageList}
                            totalPages={totalPagesList}
                            onPageChange={setCurrentPageList}
                        />
                    )}
                </>
            );
        }

        if (viewType === 'icons') {
            return (
                <>
                    <div className="patients-icons">
                        {paginatedPatientsIcons.map(patient => renderPatientIcon(patient))}
                    </div>
                    {filteredPatients.length > itemsPerPage && (
                        <PaginationControls
                            currentPage={currentPageIcons}
                            totalPages={totalPagesIcons}
                            onPageChange={setCurrentPageIcons}
                        />
                    )}
                </>
            );
        }
    };

    return (
        <div className="patients-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Gestión de Pacientes</h1>
                    <p>Administra las mascotas y sus respectivos dueños.</p>
                </div>
                <div className="header-actions">
                    <div className="unified-nav">
                        <button 
                            className={`nav-tab ${viewType === 'list' ? 'active' : ''}`}
                            onClick={() => handleViewTypeChange('list')}
                            data-id="list"
                            title="Vista de lista"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="8" y1="6" x2="21" y2="6"></line>
                                <line x1="8" y1="12" x2="21" y2="12"></line>
                                <line x1="8" y1="18" x2="21" y2="18"></line>
                                <line x1="3" y1="6" x2="3.01" y2="6"></line>
                                <line x1="3" y1="12" x2="3.01" y2="12"></line>
                                <line x1="3" y1="18" x2="3.01" y2="18"></line>
                            </svg>
                        </button>
                        <button 
                            className={`nav-tab ${viewType === 'grid' ? 'active' : ''}`}
                            onClick={() => handleViewTypeChange('grid')}
                            data-id="grid"
                            title="Vista de tarjetas"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="3" width="7" height="7"></rect>
                                <rect x="14" y="3" width="7" height="7"></rect>
                                <rect x="14" y="14" width="7" height="7"></rect>
                                <rect x="3" y="14" width="7" height="7"></rect>
                            </svg>
                        </button>
                        <button 
                            className={`nav-tab ${viewType === 'icons' ? 'active' : ''}`}
                            onClick={() => handleViewTypeChange('icons')}
                            data-id="icons"
                            title="Vista de iconos"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="6" cy="6" r="3"></circle>
                                <circle cx="18" cy="6" r="3"></circle>
                                <circle cx="6" cy="18" r="3"></circle>
                                <circle cx="18" cy="18" r="3"></circle>
                            </svg>
                        </button>
                        <button 
                            className="nav-action-btn notification-btn" 
                            onClick={() => setIsNotificationModalOpen(true)}
                            style={{ background: 'var(--primary-color)', color: 'white' }}
                            title="Gestión de Notificaciones"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                                <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                            </svg>
                        </button>
                        <button 
                            className="nav-action-btn" 
                            onClick={() => setIsModalOpen(true)}
                            title="Nuevo Paciente"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="16"></line>
                                <line x1="8" y1="12" x2="16" y2="12"></line>
                            </svg>
                        </button>
                    </div>
                </div>
            </header>

            <div className="filters-bar foxy-glass">
                <div className="search-box">
                    <i className="fi fi-ts-search"></i>
                    <input
                        type="text"
                        placeholder="Buscar por nombre de mascota o dueño..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="filter-options">
                    <FoxySelect
                        compact
                        value="all"
                        onChange={() => {}}
                        options={[
                            { value: 'all', label: 'Todas las especies' },
                            { value: 'Perro', label: 'Perros' },
                            { value: 'Gato', label: 'Gatos' },
                            { value: 'Otro', label: 'Otros' },
                        ]}
                    />
                </div>
            </div>

            {loading ? (
                <div className="loading-state foxy-glass">
                    <div className="loading-spinner"></div>
                    <p>Cargando pacientes...</p>
                </div>
            ) : (
                renderView()
            )}

            <AddPatientModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                onSuccess={fetchPatients}
                initialData={editingPatient}
            />

            <PatientClinicalRecord
                isOpen={isClinicalRecordOpen}
                onClose={() => {
                    setIsClinicalRecordOpen(false);
                    setInitialFormTab(null);
                }}
                patient={selectedPatient}
                initialFormTab={initialFormTab}
            />

            <NotificationManagement
                isOpen={isNotificationModalOpen}
                onClose={() => setIsNotificationModalOpen(false)}
                patients={patients}
                ownersMap={ownersMap}
            />
        </div>
    );
};

// Componente de controles de paginación
const PaginationControls = ({ currentPage, totalPages, onPageChange }) => {
    return (
        <div className="pagination-controls">
            <button
                className="pagination-btn"
                onClick={() => onPageChange(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                title="Página anterior"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
            </button>
            
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => {
                const isActive = currentPage === pageNum;
                return (
                    <button
                        key={pageNum}
                        className={`pagination-btn ${isActive ? 'active' : ''}`}
                        onClick={() => onPageChange(pageNum)}
                        title={`Página ${pageNum}`}
                    >
                        {pageNum}
                    </button>
                );
            })}
            
            <button
                className="pagination-btn"
                onClick={() => onPageChange(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                title="Página siguiente"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
            </button>
        </div>
    );
};

export default Patients;
