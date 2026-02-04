import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { List } from 'react-window';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { getTenantQuery, deleteWithTenant } from '../lib/supabaseClient';
import { cacheGet, cacheSet, isOnline } from '../lib/offlineCache';
import { useDebounce } from '../hooks/useDebounce';
import AddProductModal from './AddProductModal';
import { logger } from '../lib/logger';
import './Inventory.css';

const ITEMS_PER_PAGE = 10;

const Inventory = () => {
    const { tenantId } = useTenant();
    const { showError } = useToast();
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const [loading, setLoading] = useState(true);
    const [items, setItems] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);

    const fetchInventory = useCallback(async () => {
        if (!tenantId) return;
        
        try {
            setLoading(true);
            
            // Intentar primero con columnas básicas que sabemos que existen
            let data = null;
            let error = null;
            
            try {
                // Intentar con todas las columnas incluyendo las nuevas
                const result = await getTenantQuery('inventory', tenantId)
                    .select('id, name, category, stock, unit, price, status, cost, min_stock, units_per_box, loose_units, unit_price, created_at')
                    .order('name', { ascending: true });
                
                if (result.error) {
                    // Si falla, intentar sin las columnas nuevas
                    logger.warn('Error con columnas completas, intentando sin columnas nuevas:', result.error.message);
                    const basicResult = await getTenantQuery('inventory', tenantId)
                        .select('id, name, category, stock, unit, price, status, created_at')
                        .order('name', { ascending: true });
                    
                    if (basicResult.error) throw basicResult.error;
                    data = basicResult.data || [];
                } else {
                    data = result.data || [];
                }
            } catch (basicError) {
                logger.warn('Error con consulta básica:', basicError.message);
                // Si falla incluso la básica, intentar con menos columnas
                try {
                    const result = await getTenantQuery('inventory', tenantId)
                        .select('id, name, category, stock, unit, price, status')
                        .order('name', { ascending: true });
                    
                    if (result.error) throw result.error;
                    data = result.data || [];
                } catch (minimalError) {
                    error = minimalError;
                    logger.error('Error cargando inventario:', minimalError.message);
                }
            }
            
            if (error) throw error;
            
            // Enriquecer datos con valores por defecto para columnas opcionales
            const enrichedData = (data || []).map(item => ({
                ...item,
                cost: item.cost || 0,
                min_stock: item.min_stock || 10,
                units_per_box: item.units_per_box || 1,
                loose_units: item.loose_units || 0,
                unit_price: item.unit_price || null
            }));
            
            setItems(enrichedData);
            await cacheSet('inventory:list', enrichedData);
        } catch (error) {
            logger.error('Error cargando inventario:', error.message);
            // Offline fallback
            if (!isOnline()) {
                const cached = await cacheGet('inventory:list');
                if (cached) setItems(cached);
            } else {
                // Si hay error pero estamos online, mostrar array vacío
                setItems([]);
            }
        } finally {
            setLoading(false);
        }
    }, [tenantId]);

    useEffect(() => {
        if (tenantId) {
            fetchInventory();
        }
    }, [tenantId, fetchInventory]);

    useEffect(() => {
        const onChanged = () => {
            if (tenantId) {
                fetchInventory();
            }
        };
        window.addEventListener('foxy:inventory-changed', onChanged);
        return () => window.removeEventListener('foxy:inventory-changed', onChanged);
    }, [tenantId, fetchInventory]);

    const handleDeleteItem = async (item) => {
        const confirmMessage = `¿Estás seguro de que deseas eliminar "${item.name}"?\n\nEsta acción no se puede deshacer.`;
        
        if (!window.confirm(confirmMessage)) {
            return;
        }

        try {
            const { error } = await deleteWithTenant('inventory', item.id, tenantId);

            if (error) throw error;

            // Actualizar la lista local
            setItems(items.filter(i => i.id !== item.id));
            
            // Actualizar caché
            const updatedItems = items.filter(i => i.id !== item.id);
            await cacheSet('inventory:list', updatedItems);
            
            // Disparar evento para que otros módulos se actualicen
            window.dispatchEvent(new Event('foxy:inventory-changed'));
        } catch (error) {
            logger.error('Error al eliminar producto:', error.message);
            showError('Error al eliminar el producto. Por favor, intenta nuevamente.');
        }
    };

    // Memoizar filtrado para evitar recálculos innecesarios (usando debouncedSearchTerm)
    const filteredItems = useMemo(() => 
        items.filter(item =>
            item.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
            item.category.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
        ),
        [items, debouncedSearchTerm]
    );

    // Calcular alertas de stock bajo
    const lowStockItems = items.filter(item => {
        const minStock = item.min_stock || 10;
        return item.stock <= minStock && item.stock > 0;
    });

    const outOfStockItems = items.filter(item => item.stock === 0);

    // Componente de fila virtualizada para inventario (solo desktop)
    const VirtualizedInventoryRow = React.memo(({ index, style, items, setSelectedItem, setIsModalOpen, handleDeleteItem }) => {
        const item = items[index];
        
        if (!item) return null;
        
        const minStock = item.min_stock || 10;
        const isLowStock = item.stock <= minStock;
        const isOutOfStock = item.stock === 0;
        
        return (
            <div style={style} className="virtualized-row-wrapper">
                <table className="inventory-table" style={{ width: '100%', tableLayout: 'fixed' }}>
                    <tbody>
                        <tr className={isOutOfStock ? 'out-of-stock' : isLowStock ? 'low-stock' : ''}>
                            <td>
                                <strong>{item.name}</strong>
                                {isLowStock && (
                                    <span className="stock-alert-badge">
                                        <i className="fi fi-ts-exclamation"></i> Stock Bajo
                                    </span>
                                )}
                            </td>
                            <td><span className="category-tag">{item.category}</span></td>
                            <td>
                                <span className={`stock-level ${isOutOfStock ? 'out' : isLowStock ? 'low' : ''}`}>
                                    {item.stock}
                                </span>
                                {minStock && (
                                    <small className="min-stock-info">Mín: {minStock}</small>
                                )}
                            </td>
                            <td>{item.unit}</td>
                            <td>${Number(item.price).toFixed(2)}</td>
                            <td>
                                <span className={`status-pill ${item.status.toLowerCase().replace(' ', '-')}`}>
                                    {item.status}
                                </span>
                            </td>
                            <td>
                                <div className="table-actions">
                                    <button
                                        className="icon-btn icon-btn-edit"
                                        title="Editar"
                                        onClick={() => {
                                            setSelectedItem(item);
                                            setIsModalOpen(true);
                                        }}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                        </svg>
                                    </button>
                                    <button
                                        className="icon-btn icon-btn-delete"
                                        title="Eliminar"
                                        onClick={() => handleDeleteItem(item)}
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
                    </tbody>
                </table>
            </div>
        );
    });

    return (
        <div className="inventory-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Inventario y Farmacia</h1>
                    <p>Control de stock de medicamentos, insumos y productos de venta.</p>
                </div>
                <div className="header-actions">
                    <button 
                        className="btn-secondary" 
                        onClick={() => {
                            setSelectedItem(null);
                            setIsModalOpen(true);
                        }}
                        title="Agregar Producto"
                    >
                        <i className="fi fi-ts-box-open-full"></i>
                    </button>
                </div>
            </header>

            {(lowStockItems.length > 0 || outOfStockItems.length > 0) && (
                <div className="stock-alerts foxy-glass">
                    {outOfStockItems.length > 0 && (
                        <div className="alert-item critical">
                            <i className="fi fi-ts-exclamation"></i>
                            <div>
                                <strong>Stock Agotado: {outOfStockItems.length} producto(s)</strong>
                                <p>{outOfStockItems.map(item => item.name).join(', ')}</p>
                            </div>
                        </div>
                    )}
                    {lowStockItems.length > 0 && (
                        <div className="alert-item warning">
                            <i className="fi fi-ts-exclamation"></i>
                            <div>
                                <strong>Stock Bajo: {lowStockItems.length} producto(s)</strong>
                                <p>{lowStockItems.map(item => item.name).join(', ')}</p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="filters-bar foxy-glass">
                <div className="search-box">
                    <i className="fi fi-ts-search"></i>
                    <input
                        type="text"
                        placeholder="Buscar por nombre o categoría..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {loading ? (
                <div className="loading-state foxy-glass">Contando existencia...</div>
            ) : (
                <>
                    {/* Vista de tabla para desktop */}
                    <div className="inventory-table-container foxy-glass desktop-table">
                        <table className="inventory-table">
                            <thead>
                                <tr>
                                    <th><i className="fi fi-ts-box-alt"></i> Producto</th>
                                    <th>Categoría</th>
                                    <th><i className="fi fi-ts-boxes"></i> Stock</th>
                                    <th>Unidad</th>
                                    <th><i className="fi fi-ts-dollar"></i> Precio Venta</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredItems.length > 0 ? paginatedItems.map(item => {
                                    const minStock = item.min_stock || 10;
                                    const isLowStock = item.stock <= minStock;
                                    const isOutOfStock = item.stock === 0;
                                    
                                    return (
                                        <tr key={item.id} className={isOutOfStock ? 'out-of-stock' : isLowStock ? 'low-stock' : ''}>
                                            <td>
                                                <strong>{item.name}</strong>
                                                {isLowStock && (
                                                    <span className="stock-alert-badge">
                                                        <i className="fi fi-ts-exclamation"></i> Stock Bajo
                                                    </span>
                                                )}
                                            </td>
                                            <td><span className="category-tag">{item.category}</span></td>
                                            <td>
                                                <span className={`stock-level ${isOutOfStock ? 'out' : isLowStock ? 'low' : ''}`}>
                                                    {item.stock}
                                                </span>
                                                {minStock && (
                                                    <small className="min-stock-info">Mín: {minStock}</small>
                                                )}
                                            </td>
                                            <td>{item.unit}</td>
                                            <td>${Number(item.price).toFixed(2)}</td>
                                            <td>
                                                <span className={`status-pill ${item.status.toLowerCase().replace(' ', '-')}`}>
                                                    {item.status}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="table-actions">
                                                    <button
                                                        className="icon-btn icon-btn-edit"
                                                        title="Editar"
                                                        onClick={() => {
                                                            setSelectedItem(item);
                                                            setIsModalOpen(true);
                                                        }}
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                        </svg>
                                                    </button>
                                                    <button
                                                        className="icon-btn icon-btn-delete"
                                                        title="Eliminar"
                                                        onClick={() => handleDeleteItem(item)}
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
                                    );
                                }) : (
                                    <tr className="empty-row"><td colSpan="7"><div className="empty-state-inner"><i className="fi fi-ts-box-open-full empty-icon-big"></i><p>No hay productos en inventario.</p></div></td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Vista de cards para móvil */}
                    <div className="inventory-cards mobile-cards">
                        {filteredItems.length > 0 ? paginatedItems.map(item => {
                            const minStock = item.min_stock || 10;
                            const isLowStock = item.stock <= minStock;
                            const isOutOfStock = item.stock === 0;
                            
                            return (
                                <div key={item.id} className={`inventory-card foxy-glass ${isOutOfStock ? 'out-of-stock' : isLowStock ? 'low-stock' : ''}`}>
                                    <div className="inventory-card-header">
                                        <div className="inventory-card-title">
                                            <h3>{item.name}</h3>
                                            <span className={`status-pill ${item.status.toLowerCase().replace(' ', '-')}`}>
                                                {item.status}
                                            </span>
                                            {isLowStock && (
                                                <span className="stock-alert-badge">
                                                    <i className="fi fi-ts-exclamation"></i> Stock Bajo
                                                </span>
                                            )}
                                        </div>
                                        <div className="inventory-card-actions">
                                            <button
                                                className="icon-btn icon-btn-edit"
                                                title="Editar"
                                                onClick={() => {
                                                    setSelectedItem(item);
                                                    setIsModalOpen(true);
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                </svg>
                                            </button>
                                            <button
                                                className="icon-btn icon-btn-delete"
                                                title="Eliminar"
                                                onClick={() => handleDeleteItem(item)}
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
                                    <div className="inventory-card-body">
                                        <div className="inventory-info-row">
                                            <span className="info-label">Categoría:</span>
                                            <span className="info-value">
                                                <span className="category-tag">{item.category}</span>
                                            </span>
                                        </div>
                                        <div className="inventory-info-row">
                                            <span className="info-label">Stock:</span>
                                            <span className={`info-value stock-level ${isOutOfStock ? 'out' : isLowStock ? 'low' : ''}`}>
                                                {item.stock}
                                                {minStock && (
                                                    <small className="min-stock-info">Mín: {minStock}</small>
                                                )}
                                            </span>
                                        </div>
                                        <div className="inventory-info-row">
                                            <span className="info-label">Unidad:</span>
                                            <span className="info-value">{item.unit}</span>
                                        </div>
                                        <div className="inventory-info-row">
                                            <span className="info-label">Precio Venta:</span>
                                            <span className="info-value">${Number(item.price).toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        }) : (
                            <div className="empty-state foxy-glass">
                                <div className="empty-state-inner">
                                    <i className="fi fi-ts-box-open-full empty-icon-big"></i>
                                    <p>No hay productos en inventario.</p>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}

            {!loading && filteredItems.length > ITEMS_PER_PAGE && (
                <div className="pagination-bar foxy-glass">
                    <span className="pagination-info">
                        Mostrando {(currentPage - 1) * ITEMS_PER_PAGE + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, filteredItems.length)} de {filteredItems.length}
                    </span>
                    <PaginationControls
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </div>
            )}

            <AddProductModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={fetchInventory}
                initialData={selectedItem}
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

export default Inventory;
