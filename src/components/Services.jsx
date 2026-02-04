import React, { useState, useEffect, useMemo } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery, deleteWithTenant } from '../lib/supabaseClient';
import { isTableOrRelationNotFound } from '../lib/errorHandler';
import { useToast } from '../contexts/ToastContext';
import { cacheGet, cacheSet, isOnline } from '../lib/offlineCache';
import { useDebounce } from '../hooks/useDebounce';
import AddServiceModal from './AddServiceModal';
import FoxySelect from './ui/FoxySelect';
import { logger } from '../lib/logger';
import './Services.css';

const ITEMS_PER_PAGE = 10;

const Services = () => {
    const { tenantId } = useTenant();
    const { showSuccess, showError } = useToast();
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const [loading, setLoading] = useState(true);
    const [services, setServices] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedService, setSelectedService] = useState(null);
    const [filterCategory, setFilterCategory] = useState('Todas');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' o 'list'
    const [currentPage, setCurrentPage] = useState(1);

    useEffect(() => {
        if (tenantId) {
            fetchServices();
        }
    }, [tenantId]);

    const fetchServices = async () => {
        if (!tenantId) return;
        
        try {
            setLoading(true);
            const { data, error } = await getTenantQuery('services', tenantId)
                .select('id, name, description, category, price, duration, status, created_at')
                .order('name', { ascending: true });

            if (error) throw error;
            setServices(data || []);
            await cacheSet('services:list', data || []);
        } catch (error) {
            logger.error('Error cargando servicios:', error);
            
            // Provide helpful error message for missing table
            if (isTableOrRelationNotFound(error)) {
                const detailedMessage = `La tabla 'services' no existe. Ejecuta crear_tabla_services.sql en Supabase SQL Editor.`;
                showError(detailedMessage);
            } else {
                // Offline fallback
                if (!isOnline()) {
                    const cached = await cacheGet('services:list');
                    if (cached) {
                        setServices(cached);
                        return;
                    }
                }
                showError('Error al cargar servicios: ' + error.message);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (service) => {
        setSelectedService(service);
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Estás seguro de que deseas eliminar este servicio? Esta acción no se puede deshacer.')) {
            try {
                const { error } = await deleteWithTenant('services', id, tenantId);

                if (error) throw error;
                showSuccess('Servicio eliminado correctamente');
                fetchServices();
            } catch (error) {
                showError('Error al eliminar servicio: ' + error.message);
            }
        }
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedService(null);
    };

    // Memoizar filtrado y categorías para evitar recálculos innecesarios (usando debouncedSearchTerm)
    const filteredServices = useMemo(() => 
        services.filter(service => {
            const matchesSearch = service.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
                (service.description && service.description.toLowerCase().includes(debouncedSearchTerm.toLowerCase()));
            const matchesCategory = filterCategory === 'Todas' || service.category === filterCategory;
            return matchesSearch && matchesCategory;
        }),
        [services, debouncedSearchTerm, filterCategory]
    );

    const totalPages = Math.max(1, Math.ceil(filteredServices.length / ITEMS_PER_PAGE));
    const paginatedServices = useMemo(() => 
        filteredServices.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE),
        [filteredServices, currentPage]
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearchTerm, filterCategory]);

    const categories = useMemo(() => 
        ['Todas', ...new Set(services.map(s => s.category).filter(Boolean))],
        [services]
    );
    
    const categoryOptions = useMemo(() => 
        categories.map(cat => ({
            value: cat,
            label: cat
        })),
        [categories]
    );

    return (
        <div className="services-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Servicios Veterinarios</h1>
                    <p>Gestiona los servicios ofrecidos por la clínica y sus precios.</p>
                </div>
                <div className="header-actions">
                    <div className="unified-nav">
                        <button
                            className={`nav-tab ${viewMode === 'grid' ? 'active' : ''}`}
                            onClick={() => setViewMode('grid')}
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
                            className={`nav-tab ${viewMode === 'list' ? 'active' : ''}`}
                            onClick={() => setViewMode('list')}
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
                            className="nav-action-btn" 
                            onClick={() => setIsModalOpen(true)}
                            title="Nuevo Servicio"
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
                        placeholder="Buscar por nombre o descripción..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="filter-options">
                    <FoxySelect
                        value={filterCategory}
                        onChange={(value) => setFilterCategory(value)}
                        options={categoryOptions}
                        placeholder="Todas"
                        compact={false}
                        fullWidth={false}
                    />
                </div>
            </div>

            {loading ? (
                <div className="loading-state foxy-glass">Cargando servicios...</div>
            ) : viewMode === 'grid' ? (
                <div className="services-grid">
                    {filteredServices.length > 0 ? paginatedServices.map(service => (
                        <div key={service.id} className="service-card foxy-glass">
                            <div className="service-header">
                                <div className="service-title-section">
                                    <h3>{service.name}</h3>
                                    <span className="service-category">{service.category}</span>
                                </div>
                                <button
                                    className="delete-btn-corner"
                                    onClick={() => handleDelete(service.id)}
                                    title="Eliminar servicio"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                        <line x1="10" y1="11" x2="10" y2="17"></line>
                                        <line x1="14" y1="11" x2="14" y2="17"></line>
                                    </svg>
                                </button>
                            </div>
                            
                            {service.description && (
                                <p className="service-description">{service.description}</p>
                            )}

                            <div className="service-details">
                                <div className="service-detail-item">
                                    <i className="fi fi-ts-dollar"></i>
                                    <div>
                                        <span className="detail-label">Precio</span>
                                        <span className="detail-value price">${Number(service.price).toFixed(2)}</span>
                                    </div>
                                </div>
                                {service.duration && (
                                    <div className="service-detail-item">
                                        <i className="fi fi-ts-clock"></i>
                                        <div>
                                            <span className="detail-label">Duración</span>
                                            <span className="detail-value">{service.duration} min</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="service-footer">
                                <span className={`status-badge ${service.status?.toLowerCase() === 'activo' ? 'active' : 'inactive'}`}>
                                    {service.status || 'Activo'}
                                </span>
                                <button
                                    className="edit-service-btn-icon"
                                    onClick={() => handleEdit(service)}
                                    title="Editar servicio"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    )) : (
                        <div className="empty-state foxy-glass">
                            <i className="fi fi-ts-stethoscope empty-icon-big"></i>
                            <p>No hay servicios registrados aún.</p>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    {/* Vista de tabla para desktop */}
                    <div className="services-table-container foxy-glass desktop-table">
                        <table className="services-table">
                            <thead>
                                <tr>
                                    <th><i className="fi fi-ts-clipboard-list"></i> Servicio</th>
                                    <th>Categoría</th>
                                    <th>Descripción</th>
                                    <th><i className="fi fi-ts-dollar"></i> Precio</th>
                                    <th><i className="fi fi-ts-clock"></i> Duración</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredServices.length > 0 ? paginatedServices.map(service => (
                                    <tr key={service.id}>
                                        <td>
                                            <div className="service-list-name">
                                                <strong>{service.name}</strong>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="service-category">{service.category}</span>
                                        </td>
                                        <td>
                                            <span className="service-description-list">
                                                {service.description || '-'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="service-price-list">${Number(service.price).toFixed(2)}</span>
                                        </td>
                                        <td>
                                            {service.duration ? `${service.duration} min` : '-'}
                                        </td>
                                        <td>
                                            <span className={`status-badge ${service.status?.toLowerCase() === 'activo' ? 'active' : 'inactive'}`}>
                                                {service.status || 'Activo'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="table-actions">
                                                <button
                                                    className="icon-btn icon-btn-edit"
                                                    title="Editar"
                                                    onClick={() => handleEdit(service)}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                    </svg>
                                                </button>
                                                <button
                                                    className="icon-btn icon-btn-delete"
                                                    title="Eliminar"
                                                    onClick={() => handleDelete(service.id)}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="3 6 5 6 21 6"></polyline>
                                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                        <line x1="10" y1="11" x2="10" y2="17"></line>
                                                        <line x1="14" y1="11" x2="14" y2="17"></line>
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr className="empty-row">
                                        <td colSpan="7">
                                            <div className="empty-state-inner">
                                                <i className="fi fi-ts-stethoscope empty-icon-big"></i>
                                                <p>No hay servicios registrados aún.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Vista de cards para móvil */}
                    <div className="services-cards mobile-cards">
                        {filteredServices.length > 0 ? paginatedServices.map(service => (
                            <div key={service.id} className="service-card-list foxy-glass">
                                <div className="service-card-header">
                                    <div className="service-card-title">
                                        <h3>{service.name}</h3>
                                        <span className={`status-badge ${service.status?.toLowerCase() === 'activo' ? 'active' : 'inactive'}`}>
                                            {service.status || 'Activo'}
                                        </span>
                                    </div>
                                    <div className="service-card-actions">
                                        <button
                                            className="icon-btn icon-btn-edit"
                                            title="Editar"
                                            onClick={() => handleEdit(service)}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                            </svg>
                                        </button>
                                        <button
                                            className="icon-btn icon-btn-delete"
                                            title="Eliminar"
                                            onClick={() => handleDelete(service.id)}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                                <div className="service-card-body">
                                    <div className="service-info-row">
                                        <span className="info-label">Categoría:</span>
                                        <span className="info-value">
                                            <span className="service-category">{service.category}</span>
                                        </span>
                                    </div>
                                    {service.description && (
                                        <div className="service-info-row">
                                            <span className="info-label">Descripción:</span>
                                            <span className="info-value">{service.description}</span>
                                        </div>
                                    )}
                                    <div className="service-info-row">
                                        <span className="info-label">Precio:</span>
                                        <span className="info-value service-price-list">${Number(service.price).toFixed(2)}</span>
                                    </div>
                                    {service.duration && (
                                        <div className="service-info-row">
                                            <span className="info-label">Duración:</span>
                                            <span className="info-value">{service.duration} min</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )) : (
                            <div className="empty-state foxy-glass">
                                <div className="empty-state-inner">
                                    <i className="fi fi-ts-stethoscope empty-icon-big"></i>
                                    <p>No hay servicios registrados aún.</p>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}

            {!loading && filteredServices.length > ITEMS_PER_PAGE && (
                <div className="pagination-bar foxy-glass">
                    <span className="pagination-info">
                        Mostrando {(currentPage - 1) * ITEMS_PER_PAGE + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, filteredServices.length)} de {filteredServices.length}
                    </span>
                    <PaginationControls
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </div>
            )}

            <AddServiceModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                onSuccess={fetchServices}
                initialData={selectedService}
            />
        </div>
    );
};

// Controles de paginación (10 por página)
const PaginationControls = ({ currentPage, totalPages, onPageChange }) => (
    <div className="pagination-controls">
        <button
            type="button"
            className="pagination-btn"
            onClick={() => onPageChange(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            title="Página anterior"
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
            <button
                key={pageNum}
                type="button"
                className={`pagination-btn ${currentPage === pageNum ? 'active' : ''}`}
                onClick={() => onPageChange(pageNum)}
                title={`Página ${pageNum}`}
            >
                {pageNum}
            </button>
        ))}
        <button
            type="button"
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

// Función auxiliar para obtener iconos según la categoría
const getServiceIcon = (category) => {
    const iconMap = {
        'Consulta': 'fi-ts-stethoscope',
        'Vacunación': 'fi-ts-syringe',
        'Cirugía': 'fi-ts-scissors',
        'Tratamiento': 'fi-ts-pills',
        'Odontología': 'fi-ts-tooth',
        'Diagnóstico': 'fi-ts-microscope',
        'Laboratorio': 'fi-ts-flask',
        'Urgencia': 'fi-ts-ambulance',
        'default': 'fi-ts-medical'
    };
    return iconMap[category] || iconMap['default'];
};

export default Services;
