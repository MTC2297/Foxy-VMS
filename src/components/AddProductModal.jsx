import React, { useState, useEffect } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { insertWithTenant, updateWithTenant } from '../lib/supabaseClient';
import FoxySelect from './ui/FoxySelect';
import { logger } from '../lib/logger';
import './AddProductModal.css';

const AddProductModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { tenantId } = useTenant();
    const defaultData = {
        name: '',
        category: 'Medicamento',
        stock: 0,
        unit: 'Unidad',
        price: '',
        cost: '',
        min_stock: 10,
        units_per_box: 1,
        loose_units: 0,
        unit_price: '',
        status: 'Disponible'
    };

    const [formData, setFormData] = useState(defaultData);
    const [saving, setSaving] = useState(false);

    const isEdit = !!(initialData && initialData.id);

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                // Normalizar los valores numéricos a strings para los inputs
                setFormData({
                    ...initialData,
                    stock: initialData.stock?.toString() || '0',
                    cost: initialData.cost !== null && initialData.cost !== undefined ? initialData.cost.toString() : '',
                    price: initialData.price !== null && initialData.price !== undefined ? initialData.price.toString() : '',
                    min_stock: initialData.min_stock?.toString() || '10',
                    units_per_box: initialData.units_per_box?.toString() || '1',
                    loose_units: initialData.loose_units?.toString() || '0',
                    unit_price: initialData.unit_price !== null && initialData.unit_price !== undefined ? initialData.unit_price.toString() : ''
                });
            } else {
                setFormData(defaultData);
            }
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            // Helper para convertir a número correctamente
            const parseDecimal = (value, defaultValue = 0.00) => {
                if (value === '' || value === null || value === undefined) return defaultValue;
                const parsed = parseFloat(String(value));
                return isNaN(parsed) ? defaultValue : Number(parsed.toFixed(2));
            };

            // Preparar los valores numéricos correctamente
            const costValue = formData.cost === '' || formData.cost === null || formData.cost === undefined 
                ? 0.00 
                : parseDecimal(formData.cost, 0.00);
            
            const unitPriceValue = formData.unit_price === '' || formData.unit_price === null || formData.unit_price === undefined
                ? null
                : parseDecimal(formData.unit_price, 0.00);
            
            // Asegurar que units_per_box siempre sea un número válido (mínimo 1)
            let unitsPerBoxValue = 1;
            const unitsPerBoxStr = String(formData.units_per_box || '');
            if (unitsPerBoxStr !== '' && unitsPerBoxStr !== '0' && unitsPerBoxStr !== 'null' && unitsPerBoxStr !== 'undefined') {
                const parsed = parseInt(unitsPerBoxStr, 10);
                unitsPerBoxValue = (!isNaN(parsed) && parsed > 0) ? parsed : 1;
            }
            
            logger.debug('🔍 Procesando valores del formulario:', {
                'formData.cost': formData.cost,
                'formData.unit_price': formData.unit_price,
                'formData.units_per_box': formData.units_per_box,
                'costValue': costValue,
                'unitPriceValue': unitPriceValue,
                'unitsPerBoxValue': unitsPerBoxValue
            });

            const basePayload = {
                name: formData.name,
                category: formData.category,
                stock: parseInt(formData.stock) || 0,
                unit: formData.unit || 'Unidad',
                price: parseFloat(formData.price) || 0.00,
                status: formData.status || 'Disponible',
                // Campos importantes - siempre incluirlos
                cost: costValue,
                min_stock: parseInt(formData.min_stock) || 10,
                units_per_box: unitsPerBoxValue,
                loose_units: parseInt(formData.loose_units) || 0,
                unit_price: unitPriceValue
            };

            // Validación final de valores numéricos
            if (basePayload.cost === null || isNaN(basePayload.cost)) {
                basePayload.cost = 0.00;
            }
            
            if (basePayload.units_per_box === null || isNaN(basePayload.units_per_box) || basePayload.units_per_box < 1) {
                basePayload.units_per_box = 1;
            }
            
            // Log para debugging - mostrar el payload completo
            logger.debug('📦 Guardando producto con payload completo:', JSON.stringify(basePayload, null, 2));
            logger.debug('📦 Valores específicos:', {
                cost: basePayload.cost,
                unit_price: basePayload.unit_price,
                units_per_box: basePayload.units_per_box,
                min_stock: basePayload.min_stock,
                loose_units: basePayload.loose_units,
                'cost type': typeof basePayload.cost,
                'unit_price type': typeof basePayload.unit_price,
                'units_per_box type': typeof basePayload.units_per_box
            });

            const saveWithRetry = async (payload) => {
                // Asegurar que todos los valores numéricos sean del tipo correcto
                const finalPayload = {
                    ...payload,
                    cost: Number(payload.cost) || 0.00,
                    min_stock: Number(payload.min_stock) || 10,
                    units_per_box: Number(payload.units_per_box) || 1,
                    loose_units: Number(payload.loose_units) || 0,
                    unit_price: payload.unit_price === null || payload.unit_price === undefined || payload.unit_price === '' 
                        ? null 
                        : Number(payload.unit_price) || null
                };
                
                logger.debug('💾 Intentando guardar con payload final:', JSON.stringify(finalPayload, null, 2));
                logger.debug('💾 Valores numéricos verificados:', {
                    cost: finalPayload.cost,
                    unit_price: finalPayload.unit_price,
                    units_per_box: finalPayload.units_per_box,
                    'cost type': typeof finalPayload.cost,
                    'unit_price type': typeof finalPayload.unit_price,
                    'units_per_box type': typeof finalPayload.units_per_box
                });
                
                if (isEdit) {
                    const result = await updateWithTenant('inventory', initialData.id, finalPayload, tenantId);
                    if (result.error) {
                        logger.error('❌ Error al actualizar:', result.error);
                        logger.error('❌ Payload enviado:', JSON.stringify(finalPayload, null, 2));
                    } else {
                        logger.debug('✅ Producto actualizado correctamente');
                        logger.debug('✅ Datos retornados:', result.data);
                        // Verificar que los valores se guardaron
                        if (result.data) {
                            logger.debug('✅ Valores guardados:', {
                                cost: result.data.cost,
                                unit_price: result.data.unit_price,
                                units_per_box: result.data.units_per_box
                            });
                        }
                    }
                    return result;
                }
                const result = await insertWithTenant('inventory', finalPayload, tenantId);
                if (result.error) {
                    logger.error('❌ Error al insertar:', result.error);
                    logger.error('❌ Payload enviado:', JSON.stringify(finalPayload, null, 2));
                } else {
                    logger.debug('✅ Producto insertado correctamente:', result.data);
                    // Verificar que los valores se guardaron
                    if (result.data) {
                        logger.debug('✅ Valores guardados:', {
                            cost: result.data.cost,
                            unit_price: result.data.unit_price,
                            units_per_box: result.data.units_per_box
                        });
                    }
                }
                return result;
            };

            // Attempt with full payload; if DB lacks some columns, show helpful messages
            // NOTA: Estos campos son importantes y deben existir en la BD
            let payload = { ...basePayload };
            let { error } = await saveWithRetry(payload);
            
            if (error) {
                // Capturar toda la información del error
                const errorMsg = String(error.message || error.details || JSON.stringify(error) || '');
                const errorCode = error.code || '';
                const errorDetails = error.details || '';
                const errorHint = error.hint || '';
                
                logger.error('❌ Error completo al guardar:', error);
                logger.error('❌ Mensaje de error:', errorMsg);
                logger.error('❌ Código de error:', errorCode);
                logger.error('❌ Detalles:', errorDetails);
                logger.error('❌ Hint:', errorHint);
                logger.error('❌ Error completo (JSON):', JSON.stringify(error, null, 2));
                
                // Detectar columnas faltantes con múltiples patrones
                let missingColumns = [];
                const fullErrorText = `${errorMsg} ${errorDetails} ${errorHint}`;
                
                // Patrón 1: "Could not find the 'column_name' column"
                const pattern1 = [...fullErrorText.matchAll(/Could not find the '([^']+)' column/g)].map(m => m[1]);
                missingColumns.push(...pattern1);
                
                // Patrón 2: column "column_name" does not exist
                const pattern2 = [...fullErrorText.matchAll(/column "([^"]+)" does not exist/g)].map(m => m[1]);
                missingColumns.push(...pattern2);
                
                // Patrón 3: column 'column_name' does not exist
                const pattern3 = [...fullErrorText.matchAll(/column '([^']+)' does not exist/g)].map(m => m[1]);
                missingColumns.push(...pattern3);
                
                // Patrón 4: Buscar cualquier referencia a columnas en el error
                const pattern4 = [...fullErrorText.matchAll(/(?:column|Column) ['"]([^'"]+)['"]/g)].map(m => m[1]);
                missingColumns.push(...pattern4);
                
                // Eliminar duplicados y filtrar valores vacíos
                missingColumns = [...new Set(missingColumns)].filter(col => col && col.trim() !== '');
                
                // Si no se detectaron columnas pero el error es 400, sugerir ejecutar el script completo
                if (missingColumns.length === 0 && (errorCode === 'PGRST116' || errorCode === '42703' || errorMsg.includes('column') || errorMsg.includes('does not exist'))) {
                    // Error relacionado con columnas pero no detectamos cuál, sugerir script completo
                    const sqlScript = `-- Agregar todas las columnas necesarias para inventario
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS cost DECIMAL(10,2) DEFAULT 0.00;
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS min_stock INTEGER DEFAULT 10;
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS units_per_box INTEGER DEFAULT 1;
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS loose_units INTEGER DEFAULT 0;
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2);`;
                    
                    logger.error('❌ Error 400 detectado - posiblemente faltan columnas');
                    alert(`⚠️ Error al guardar producto. Es posible que falten columnas en la base de datos.\n\nPor favor ejecuta este script SQL completo en Supabase SQL Editor:\n\n${sqlScript}\n\nO ejecuta el archivo: supabase_inventory_complete_schema.sql\n\nDespués de ejecutarlo, intenta guardar nuevamente.`);
                    setSaving(false);
                    return;
                }
                
                if (missingColumns.length > 0) {
                    let sqlCommands = [];
                    
                    if (missingColumns.includes('cost')) {
                        sqlCommands.push('ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS cost DECIMAL(10,2) DEFAULT 0.00;');
                    }
                    if (missingColumns.includes('unit_price')) {
                        sqlCommands.push('ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2);');
                    }
                    if (missingColumns.includes('units_per_box')) {
                        sqlCommands.push('ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS units_per_box INTEGER DEFAULT 1;');
                    }
                    if (missingColumns.includes('min_stock')) {
                        sqlCommands.push('ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS min_stock INTEGER DEFAULT 10;');
                    }
                    if (missingColumns.includes('loose_units')) {
                        sqlCommands.push('ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS loose_units INTEGER DEFAULT 0;');
                    }
                    
                    if (sqlCommands.length > 0) {
                        const sqlScript = sqlCommands.join('\n\n');
                        logger.error('❌ Columnas faltantes detectadas:', missingColumns);
                        alert(`⚠️ Faltan columnas en la base de datos:\n\n${missingColumns.join(', ')}\n\nPor favor ejecuta estos comandos SQL en Supabase SQL Editor:\n\n${sqlScript}\n\nO ejecuta el archivo completo: supabase_inventory_complete_schema.sql\n\nDespués de ejecutarlos, intenta guardar nuevamente.`);
                        setSaving(false);
                        return;
                    }
                }
                
                // Si llegamos aquí y hay error, lanzarlo normalmente
                throw error;
            }

            // Si no hay error, continuar con éxito
            logger.debug('✅ Guardado exitoso, recargando lista...');
            onSuccess();
            onClose();
            setFormData(defaultData);
            window.dispatchEvent(new Event('foxy:inventory-changed'));
        } catch (error) {
            showError('Error al guardar producto: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content product-modal foxy-glass">
                <div className="modal-header">
                    <h2>{isEdit ? <><i className='fi fi-ts-pencil-field'></i> Editar Producto</> : <><i className='fi fi-ts-box-alt'></i> Nuevo Producto / Insumo</>}</h2>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <form onSubmit={handleSubmit} className="product-form">
                    <div className="form-group">
                        <label htmlFor="product-name"><i className="fi fi-ts-box-alt"></i> Nombre del Producto</label>
                        <input
                            id="product-name"
                            name="product-name"
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Ej: Amoxicilina 500mg, Jeringas 3ml..."
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="product-category"><i className="fi fi-ts-layers"></i> Categoría</label>
                            <FoxySelect
                                id="product-category"
                                name="product-category"
                                value={formData.category}
                                onChange={(val) => setFormData({ ...formData, category: val })}
                                options={[
                                    { value: 'Medicamento', label: 'Medicamento' },
                                    { value: 'Vacuna', label: 'Vacuna' },
                                    { value: 'Insumo', label: 'Insumo' },
                                    { value: 'Alimento', label: 'Alimento' },
                                    { value: 'Accesorio', label: 'Accesorio' }
                                ]}
                                placeholder="Seleccionar categoría"
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="product-unit"><i className="fi fi-ts-scale"></i> Unidad de Medida</label>
                            <FoxySelect
                                id="product-unit"
                                name="product-unit"
                                value={formData.unit}
                                onChange={(val) => setFormData({ ...formData, unit: val })}
                                options={[
                                    { value: 'Unidad', label: 'Unidad/Pieza' },
                                    { value: 'Frasco', label: 'Frasco' },
                                    { value: 'Caja', label: 'Caja' },
                                    { value: 'ml', label: 'Mililitros (ml)' },
                                    { value: 'g', label: 'Gramos (g)' }
                                ]}
                                placeholder="Seleccionar unidad"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="product-stock"><i className="fi fi-ts-boxes"></i> Stock Inicial</label>
                            <input
                                id="product-stock"
                                name="product-stock"
                                type="number"
                                required
                                min="0"
                                value={formData.stock}
                                onChange={(e) => setFormData({ ...formData, stock: parseInt(e.target.value) || 0 })}
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="product-min-stock"><i className="fi fi-ts-exclamation"></i> Stock Mínimo (Alerta)</label>
                            <input
                                id="product-min-stock"
                                name="product-min-stock"
                                type="number"
                                required
                                min="1"
                                value={formData.min_stock}
                                onChange={(e) => setFormData({ ...formData, min_stock: parseInt(e.target.value) || 10 })}
                                placeholder="10"
                            />
                            <small>Se generará alerta cuando el stock esté por debajo de este valor</small>
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="product-cost"><i className="fi fi-ts-dollar"></i> Costo Unitario ($)</label>
                            <input
                                id="product-cost"
                                name="product-cost"
                                type="number"
                                step="0.01"
                                min="0"
                                value={formData.cost || ''}
                                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                                placeholder="0.00"
                            />
                            <small>Costo de compra del producto</small>
                        </div>
                        <div className="form-group">
                            <label htmlFor="product-price"><i className="fi fi-ts-tags"></i> Precio de Venta ($)</label>
                            <input
                                id="product-price"
                                name="product-price"
                                type="number"
                                step="0.01"
                                required
                                min="0"
                                value={formData.price}
                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                placeholder="0.00"
                            />
                            <small>Precio al que se vende al cliente</small>
                        </div>
                    </div>

                    {formData.unit === 'Caja' && (
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="product-units-per-box"><i className="fi fi-ts-box-open"></i> Unidades por Caja</label>
                                <input
                                    id="product-units-per-box"
                                    name="product-units-per-box"
                                    type="number"
                                    min="1"
                                    value={formData.units_per_box}
                                    onChange={(e) => {
                                        const value = e.target.value;
                                        setFormData({ ...formData, units_per_box: value === '' ? '' : value });
                                    }}
                                    placeholder="Ej: 10"
                                />
                                <small>Ej: 1 caja contiene 10 tabletas</small>
                            </div>
                            <div className="form-group">
                                <label htmlFor="product-loose-units"><i className="fi fi-ts-box-open-full"></i> Unidades Sueltas</label>
                                <input
                                    id="product-loose-units"
                                    name="product-loose-units"
                                    type="number"
                                    min="0"
                                    value={formData.loose_units}
                                    onChange={(e) => setFormData({ ...formData, loose_units: parseInt(e.target.value) || 0 })}
                                    placeholder="0"
                                />
                                <small>Stock suelto disponible para vender por unidad</small>
                            </div>
                        </div>
                    )}

                    {formData.unit === 'Caja' && (
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="product-unit-price"><i className="fi fi-ts-coins"></i> Precio por Unidad ($)</label>
                                <input
                                    id="product-unit-price"
                                    name="product-unit-price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={formData.unit_price}
                                    onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                                    placeholder="(opcional)"
                                />
                                <small>Si lo dejas vacío, se calcula como Precio/Caja ÷ Unidades/Caja</small>
                            </div>
                            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
                                <div style={{ opacity: 0.75, fontSize: '0.85rem' }}>
                                    Nota: el stock por caja se descuenta al facturar. Si vendes por unidad y no hay sueltas, se “abre” una caja.
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="modal-footer">
                        <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
                        <button type="submit" className="btn-save" disabled={saving}>
                            {saving ? 'Guardando...' : (isEdit ? 'Actualizar Producto' : 'Guardar Producto')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddProductModal;
