import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, getTenantQuery } from '../lib/supabaseClient';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import { jsPDF } from 'jspdf';
import FoxySelect from './ui/FoxySelect';
import { logger } from '../lib/logger';
import './CreateInvoiceModal.css';

const CreateInvoiceModal = ({ isOpen, onClose, onSuccess, prefill }) => {
    const { tenantId } = useTenant();
    const [patients, setPatients] = useState([]);
    const [inventory, setInventory] = useState([]);
    const [services, setServices] = useState([]);
    const [saving, setSaving] = useState(false);
    const [itemType, setItemType] = useState('product'); // 'product' o 'service'

    const [invoiceData, setInvoiceData] = useState({
        patient_id: '',
        items: [],
        payment_method: 'Efectivo',
        notes: ''
    });

    const [currentItem, setCurrentItem] = useState({ id: '', quantity: 1 });
    const [saleUnit, setSaleUnit] = useState('unit'); // 'unit' | 'box' (solo para inventory.unit === 'Caja')
    const modalRef = useRef(null);

    // Función helper para obtener el precio unitario CORRECTO según el tipo de venta
    const getUnitPrice = useCallback((item) => {
        // CRÍTICO: Si el item tiene sale_unit === 'unit', SIEMPRE usar unit_price
        // NO usar price porque ese es el precio de la caja completa
        if (item?.sale_unit === 'unit') {
            // Para venta por unidad, SIEMPRE usar unit_price primero
            if (item?.unit_price !== null && item?.unit_price !== undefined && item?.unit_price !== '') {
                const unitPriceNum = Number(item.unit_price);
                if (Number.isFinite(unitPriceNum) && unitPriceNum >= 0) {
                    logger.debug('💰 getUnitPrice (venta por unidad):', {
                        nombre: item.name,
                        unit_price: unitPriceNum,
                        resultado: unitPriceNum
                    });
                    return unitPriceNum;
                }
            }
            // Si unit_price no está disponible, calcular usando la fórmula con box_price
            if (item?.box_price !== null && item?.box_price !== undefined && item?.units_per_box) {
                const boxPrice = Number(item.box_price);
                const unitsPerBox = Number(item.units_per_box);
                if (Number.isFinite(boxPrice) && Number.isFinite(unitsPerBox) && unitsPerBox > 0) {
                    const calculated = boxPrice / unitsPerBox;
                    logger.debug('💰 getUnitPrice - Calculando desde box_price:', {
                        nombre: item.name,
                        box_price: boxPrice,
                        units_per_box: unitsPerBox,
                        calculado: calculated
                    });
                    return calculated;
                }
            }
            logger.error('⚠️ ERROR: Venta por unidad pero no hay precio disponible:', item);
            return 0;
        }
        
        // Para venta por caja o productos normales, usar price primero
        if (item?.price !== null && item?.price !== undefined && item?.price !== '') {
            const priceNum = Number(item.price);
            if (Number.isFinite(priceNum) && priceNum > 0) {
                return priceNum;
            }
        }
        
        // Si no hay price, usar unit_price
        if (item?.unit_price !== null && item?.unit_price !== undefined && item?.unit_price !== '') {
            const unitPriceNum = Number(item.unit_price);
            if (Number.isFinite(unitPriceNum) && unitPriceNum > 0) {
                return unitPriceNum;
            }
        }
        
        // Último recurso: usar cost
        if (item?.cost !== null && item?.cost !== undefined && item?.cost !== '') {
            const costNum = Number(item.cost);
            if (Number.isFinite(costNum) && costNum > 0) {
                return costNum;
            }
        }
        
        return 0;
    }, []);
    
    // Función helper para obtener el precio unitario - VERSIÓN MEJORADA que siempre funciona
    const getItemUnitPrice = useCallback((item) => {
        // CRÍTICO: Si es venta por unidad, NUNCA usar price (que es precio de caja)
        // SIEMPRE usar unit_price o calcular desde box_price
        if (item?.sale_unit === 'unit') {
            logger.debug('🔍 getItemUnitPrice - Item es venta por unidad:', {
                nombre: item.name,
                'tiene_unit_price': item?.unit_price !== null && item?.unit_price !== undefined,
                'tiene_box_price': item?.box_price !== null && item?.box_price !== undefined,
                'tiene_units_per_box': item?.units_per_box !== null && item?.units_per_box !== undefined,
                'tiene_price': 'price' in item,
                'unit_price_value': item?.unit_price,
                'box_price_value': item?.box_price,
                'units_per_box_value': item?.units_per_box,
                'price_value': item?.price,
                'objeto_completo': item
            });
            
            // Prioridad 1: Usar unit_price directamente (ya calculado)
            if (item?.unit_price !== null && item?.unit_price !== undefined && item?.unit_price !== '') {
                const unitPriceNum = Number(item.unit_price);
                if (Number.isFinite(unitPriceNum) && unitPriceNum >= 0) {
                    logger.debug('✅ getItemUnitPrice (venta por unidad) - usando unit_price:', {
                        nombre: item.name,
                        unit_price: unitPriceNum,
                        'NO_usando_price': !('price' in item) || item.price === undefined
                    });
                    return unitPriceNum;
                }
            }
            // Prioridad 2: Si no hay unit_price, calcular desde box_price
            if (item?.box_price && item?.units_per_box) {
                const boxPrice = Number(item.box_price);
                const unitsPerBox = Number(item.units_per_box);
                if (Number.isFinite(boxPrice) && Number.isFinite(unitsPerBox) && unitsPerBox > 0) {
                    const calculated = boxPrice / unitsPerBox;
                    logger.debug('✅ getItemUnitPrice (venta por unidad) - calculando desde box_price:', {
                        nombre: item.name,
                        box_price: boxPrice,
                        units_per_box: unitsPerBox,
                        calculado: calculated,
                        'NO_usando_price': !('price' in item) || item.price === undefined
                    });
                    return calculated;
                }
            }
            logger.error('❌ ERROR: Venta por unidad pero no hay precio disponible:', {
                item,
                'tiene_unit_price': item?.unit_price !== null && item?.unit_price !== undefined,
                'tiene_box_price': item?.box_price !== null && item?.box_price !== undefined,
                'tiene_units_per_box': item?.units_per_box !== null && item?.units_per_box !== undefined
            });
            return 0;
        }
        
        // Para venta por caja o productos normales, usar getUnitPrice normal
        return getUnitPrice(item);
    }, [getUnitPrice]);

    const fetchData = useCallback(async () => {
        if (!tenantId) {
            logger.error('❌ No hay tenantId disponible');
            return;
        }
        
        try {
            // Optimizar consultas: solo campos necesarios, filtrando por tenant
            const { data: pData } = await getTenantQuery('patients', tenantId)
                .select('id, name, owner_name, owner_id');
            
            // Incluir campos necesarios para venta por unidad de productos en caja
            const { data: iData, error: iErr } = await getTenantQuery('inventory', tenantId)
                .select('id, name, category, stock, unit, price, cost, min_stock, status, units_per_box, unit_price, loose_units');
            
            if (iErr) {
                logger.error('❌ Error fetching inventory:', iErr);
                // Si falla con campos nuevos, intentar sin ellos
                const { data: iDataFallback } = await getTenantQuery('inventory', tenantId)
                    .select('id, name, category, stock, unit, price, cost, min_stock, status');
                setInventory(iDataFallback || []);
            } else {
                logger.debug('✅ Inventario cargado:', iData?.length || 0, 'productos');
                
                // Normalizar y enriquecer los datos del inventario
                const normalizedInventory = (iData || []).map(item => {
                    // Asegurar que units_per_box sea un número válido (mínimo 1)
                    let unitsPerBox = 1;
                    if (item.units_per_box !== null && item.units_per_box !== undefined && item.units_per_box !== '') {
                        const parsed = Number(item.units_per_box);
                        unitsPerBox = (!isNaN(parsed) && parsed > 0) ? parsed : 1;
                    }
                    
                    // Asegurar que unit_price sea null o un número válido
                    let unitPrice = null;
                    if (item.unit_price !== null && item.unit_price !== undefined && item.unit_price !== '') {
                        const parsed = Number(item.unit_price);
                        unitPrice = (!isNaN(parsed) && parsed > 0) ? parsed : null;
                    }
                    
                    const normalizedItem = {
                        ...item,
                        units_per_box: unitsPerBox,
                        unit_price: unitPrice,
                        loose_units: item.loose_units !== null && item.loose_units !== undefined ? Number(item.loose_units) || 0 : 0
                    };
                    
                    // Log para verificar que unit_price se está cargando correctamente
                    if (item.unit === 'Caja' && unitPrice !== null) {
                        logger.debug('📦 Producto con unit_price configurado:', {
                            nombre: item.name,
                            unit_price_raw: item.unit_price,
                            unit_price_normalizado: unitPrice,
                            precio_caja: item.price,
                            unidades_por_caja: unitsPerBox
                        });
                    }
                    
                    return normalizedItem;
                });
                
                // Log para verificar que los campos están presentes
                if (normalizedInventory.length > 0) {
                    const boxItems = normalizedInventory.filter(item => item.unit === 'Caja');
                    logger.debug('📦 Productos en Caja encontrados:', boxItems.length);
                    boxItems.forEach(item => {
                        logger.debug('📦 Producto en Caja:', {
                            id: item.id,
                            name: item.name,
                            unit: item.unit,
                            units_per_box: item.units_per_box,
                            unit_price: item.unit_price,
                            'tiene units_per_box': 'units_per_box' in item,
                            'tiene unit_price': 'unit_price' in item,
                            'objeto completo': item
                        });
                    });
                    
                    // Buscar específicamente "amoxicilina" para debugging
                    const amoxicilina = normalizedInventory.find(item => 
                        item.name && item.name.toLowerCase().includes('amoxicilina')
                    );
                    if (amoxicilina) {
                        logger.debug('💊 Amoxicilina encontrada:', {
                            id: amoxicilina.id,
                            name: amoxicilina.name,
                            unit: amoxicilina.unit,
                            units_per_box: amoxicilina.units_per_box,
                            unit_price: amoxicilina.unit_price,
                            price: amoxicilina.price,
                            'puede calcular precio': amoxicilina.unit === 'Caja' && amoxicilina.price && amoxicilina.units_per_box > 1,
                            'objeto completo': amoxicilina
                        });
                        
                        // Advertencia si es una caja pero no está bien configurada
                        if (amoxicilina.unit === 'Caja') {
                            if (amoxicilina.units_per_box <= 1) {
                                logger.warn('⚠️ Amoxicilina es una Caja pero units_per_box <= 1. Debe ser > 1 para vender por unidad.');
                            }
                            if (!amoxicilina.unit_price && amoxicilina.units_per_box <= 1) {
                                logger.warn('⚠️ Amoxicilina no tiene unit_price configurado y units_per_box <= 1. No se puede vender por unidad.');
                            }
                        }
                    }
                }
                
                setInventory(normalizedInventory);
            }
            
            // Tolerante: algunas BD pueden no tener `status` o usar valores distintos.
            const { data: sData, error: sErr } = await getTenantQuery('services', tenantId)
                .select('id, name, description, category, price, duration, status');
            setPatients(pData || []);
            if (sErr) {
                logger.error('Error fetching services:', sErr);
                setServices([]);
            } else {
                const rows = sData || [];
                const filtered = rows.filter(s => !('status' in s) || s.status === 'Activo');
                setServices(filtered);
            }
        } catch (error) {
            logger.error('Error en fetchData:', error);
        }
    }, [tenantId]);

    useEffect(() => {
        if (isOpen && tenantId) {
            fetchData();

            if (prefill) {
                // Normalizar items prefilled: si es venta por unidad, eliminar price
                const normalizedPrefillItems = Array.isArray(prefill.items) 
                    ? prefill.items.map(item => {
                        // Si es venta por unidad, asegurar que NO tenga price
                        if (item.sale_unit === 'unit' && 'price' in item) {
                            const { price, ...itemWithoutPrice } = item;
                            logger.debug('🔧 Normalizando item prefilled (venta por unidad):', {
                                nombre: item.name,
                                'eliminando_price': price,
                                'usando_unit_price': item.unit_price,
                                'objeto_normalizado': itemWithoutPrice
                            });
                            return itemWithoutPrice;
                        }
                        return item;
                    })
                    : [];
                
                setInvoiceData({
                    patient_id: prefill.patient_id || '',
                    items: normalizedPrefillItems,
                    payment_method: prefill.payment_method || 'Efectivo',
                    notes: prefill.notes || ''
                });
                setCurrentItem({ id: '', quantity: 1 });
                setSaleUnit('unit');
                // infer itemType from the last prefilled item if present
                const lastType = normalizedPrefillItems.length > 0
                    ? (normalizedPrefillItems[normalizedPrefillItems.length - 1].item_type || 'product')
                    : 'product';
                setItemType(lastType);
            }
        }
    }, [isOpen, prefill, tenantId, fetchData]);

    // Escuchar cambios en el inventario para recargar cuando se actualice
    useEffect(() => {
        if (!tenantId) return;
        
        const handleInventoryChange = () => {
            if (isOpen && tenantId) {
                logger.debug('🔄 Recargando inventario debido a cambio externo...');
                fetchData();
            }
        };
        window.addEventListener('foxy:inventory-changed', handleInventoryChange);
        return () => window.removeEventListener('foxy:inventory-changed', handleInventoryChange);
    }, [isOpen, tenantId, fetchData]);

    if (!isOpen) return null;

    const addItem = () => {
        if (!currentItem.id) return;
        
        let selectedItem;
        if (itemType === 'product') {
            selectedItem = inventory.find(i => i.id === currentItem.id);
            logger.debug('🔍 Buscando producto en inventario:', {
                buscandoId: currentItem.id,
                encontrado: selectedItem ? 'SÍ' : 'NO',
                'producto encontrado': selectedItem ? {
                    id: selectedItem.id,
                    name: selectedItem.name,
                    unit: selectedItem.unit,
                    units_per_box: selectedItem.units_per_box,
                    unit_price: selectedItem.unit_price
                } : null,
                'todos los IDs en inventario': inventory.map(i => ({ id: i.id, name: i.name }))
            });
        } else {
            selectedItem = services.find(s => s.id === currentItem.id);
        }
        
        if (!selectedItem) {
            logger.error('❌ Producto no encontrado en inventario');
            showError('Producto no encontrado en el inventario. Por favor, recarga la página.');
            return;
        }
        
        // Para servicios, la cantidad siempre es 1 (a menos que el servicio permita múltiples)
        const quantity = itemType === 'service' ? 1 : currentItem.quantity;
        const isBoxItem = itemType === 'product' && selectedItem.unit === 'Caja';
        const chosenSaleUnit = isBoxItem ? (saleUnit || 'box') : 'unit';
        
        // Normalizar units_per_box: asegurar que sea un número válido (mínimo 1)
        let unitsPerBox = 1;
        if (selectedItem.units_per_box !== null && selectedItem.units_per_box !== undefined && selectedItem.units_per_box !== '') {
            const parsed = Number(selectedItem.units_per_box);
            unitsPerBox = (!isNaN(parsed) && parsed > 0) ? parsed : 1;
        }
        
        // Normalizar unit_price: puede ser null o un número válido > 0
        let unitPrice = null;
        if (selectedItem.unit_price !== null && selectedItem.unit_price !== undefined && selectedItem.unit_price !== '') {
            const parsed = Number(selectedItem.unit_price);
            unitPrice = (!isNaN(parsed) && parsed > 0) ? parsed : null;
        }
        
        // Si el precio por unidad no está configurado pero hay precio, calcularlo automáticamente
        // IMPORTANTE: Esto debe hacerse ANTES de la validación para que se use en la validación
        // SIEMPRE calcular el precio por unidad si hay un precio de caja disponible
        if (isBoxItem && unitPrice === null) {
            // Intentar obtener el precio de diferentes formas
            const priceValue = selectedItem.price !== null && selectedItem.price !== undefined 
                ? Number(selectedItem.price) 
                : null;
            
            if (priceValue !== null && Number.isFinite(priceValue) && priceValue > 0) {
                // Si units_per_box es válido y > 1, dividir; si es 1 o menos, usar el precio completo como precio por unidad
                if (unitsPerBox > 1) {
                    unitPrice = priceValue / unitsPerBox;
                } else {
                    // Si units_per_box es 1 o menos, el precio por unidad es igual al precio de la caja
                    unitPrice = priceValue;
                }
            }
        }
        
        // FORZAR cálculo del precio si aún es null pero hay precio de caja
        // Esto asegura que siempre tengamos un precio por unidad si hay precio de caja
        if (isBoxItem && unitPrice === null && selectedItem.price) {
            const priceValue = Number(selectedItem.price);
            if (!isNaN(priceValue) && priceValue > 0) {
                unitPrice = unitsPerBox > 1 ? (priceValue / unitsPerBox) : priceValue;
            }
        }
        
        // Debug: mostrar los valores del producto seleccionado
        logger.debug('🔍 Producto seleccionado (detalles completos):', {
            name: selectedItem.name,
            id: selectedItem.id,
            unit: selectedItem.unit,
            isBoxItem,
            chosenSaleUnit,
            units_per_box_raw: selectedItem.units_per_box,
            unit_price_raw: selectedItem.unit_price,
            price_raw: selectedItem.price,
            units_per_box_processed: unitsPerBox,
            unit_price_processed: unitPrice,
            'tipo units_per_box': typeof selectedItem.units_per_box,
            'tipo unit_price': typeof selectedItem.unit_price,
            'tipo price': typeof selectedItem.price,
            'objeto completo': selectedItem
        });
        
        // Calcular el precio unitario para la factura
        let computedUnitPrice = null;
        
        if (isBoxItem && chosenSaleUnit === 'unit') {
            // VENTA POR UNIDAD: usar unit_price si está configurado, si no calcular con fórmula
            const priceValue = Number(selectedItem.price || 0);
            
            if (!priceValue || priceValue <= 0) {
                alert(`⚠️ No se puede vender "${selectedItem.name}" por UNIDAD porque no tiene "Precio de Venta" configurado.`);
                return;
            }
            
            // Verificar si unit_price está configurado y es válido
            const configuredUnitPrice = selectedItem.unit_price !== null && 
                                       selectedItem.unit_price !== undefined && 
                                       selectedItem.unit_price !== '' &&
                                       Number(selectedItem.unit_price) > 0
                ? Number(selectedItem.unit_price)
                : null;
            
            // Si unit_price está configurado, usarlo; si no, calcular con fórmula
            computedUnitPrice = configuredUnitPrice !== null
                ? configuredUnitPrice
                : (unitsPerBox > 1 ? (priceValue / unitsPerBox) : priceValue);
            
            logger.debug('✅ Precio por unidad calculado:', {
                producto: selectedItem.name,
                precioCaja: priceValue,
                unidadesPorCaja: unitsPerBox,
                unit_price_configurado: configuredUnitPrice,
                usando_unit_price_configurado: configuredUnitPrice !== null,
                formula: configuredUnitPrice !== null ? 'usando unit_price configurado' : `${priceValue} / ${unitsPerBox}`,
                resultado: computedUnitPrice
            });
            
            // Actualizar unitPrice para que esté disponible para el resto del código
            unitPrice = computedUnitPrice;
            
        } else if (isBoxItem && chosenSaleUnit === 'box') {
            // VENTA POR CAJA: usar el precio de la caja completo
            computedUnitPrice = Number(selectedItem.price || 0);
            logger.debug('💰 Precio para factura (por caja):', computedUnitPrice);
        } else {
            // Producto normal (no caja): usar el precio normal
            computedUnitPrice = Number(selectedItem.price || selectedItem.unit_price || 0);
            logger.debug('💰 Precio para factura (producto normal):', computedUnitPrice);
        }
        
        // Agregar tipo de item para identificar si es producto o servicio
        // CRÍTICO: Cuando es venta por unidad, NO copiar price para evitar confusión
        let itemToAdd;
        
        if (isBoxItem && chosenSaleUnit === 'unit') {
            // VENTA POR UNIDAD: Crear objeto EXPLÍCITAMENTE sin price
            // CRÍTICO: NO incluir price porque ese es el precio de la caja completa
            // Solo usar unit_price que es el precio calculado por unidad
            
            // Crear objeto base sin price
            const baseItem = {
                id: selectedItem.id,
                name: selectedItem.name,
                category: selectedItem.category,
                stock: selectedItem.stock,
                unit: selectedItem.unit,
                cost: selectedItem.cost,
                min_stock: selectedItem.min_stock,
                status: selectedItem.status,
                quantity: quantity,
                item_type: itemType,
                sale_unit: 'unit', // CRÍTICO: Marcar como venta por unidad
                unit_price: computedUnitPrice, // Precio calculado con fórmula: price / units_per_box
                box_price: selectedItem.price, // Precio de caja para referencia (NO usar como precio)
                units_per_box: unitsPerBox, // Unidades por caja para referencia
                display_name: `${selectedItem.name} (Unidad)`
            };
            
            // Asegurar explícitamente que NO existe price
            itemToAdd = { ...baseItem };
            delete itemToAdd.price; // Asegurar que no existe
            
            logger.debug('🔍 Verificación final del objeto itemToAdd (venta por unidad):', {
                'tiene_price': 'price' in itemToAdd,
                'unit_price': itemToAdd.unit_price,
                'box_price': itemToAdd.box_price,
                'sale_unit': itemToAdd.sale_unit,
                'objeto_completo': JSON.parse(JSON.stringify(itemToAdd)) // Clonar para ver sin referencias
            });
        } else {
            // Venta por caja o producto normal: usar objeto completo
            itemToAdd = {
                ...selectedItem,
                quantity: quantity,
                item_type: itemType,
                sale_unit: itemType === 'product' ? chosenSaleUnit : undefined,
                unit_price: computedUnitPrice,
                display_name: itemType === 'service'
                    ? `Servicio: ${selectedItem.name}`
                    : (selectedItem.unit === 'Caja'
                        ? `${selectedItem.name} (${chosenSaleUnit === 'unit' ? 'Unidad' : 'Caja'})`
                        : selectedItem.name)
            };
        }
        
        // Log final antes de guardar - VERIFICAR que no tenga price cuando es venta por unidad
        logger.debug('💾 Guardando item en factura:', {
            nombre: itemToAdd.name,
            sale_unit: itemToAdd.sale_unit,
            unit_price: itemToAdd.unit_price,
            price: itemToAdd.price, // Debe ser undefined cuando es venta por unidad
            box_price: itemToAdd.box_price,
            units_per_box: itemToAdd.units_per_box,
            quantity: itemToAdd.quantity,
            'precio_total_calculado': itemToAdd.unit_price * itemToAdd.quantity,
            'tiene_propiedad_price': 'price' in itemToAdd, // Debe ser false cuando es venta por unidad
            'objeto_completo': itemToAdd
        });
        
        // VERIFICACIÓN CRÍTICA: Si es venta por unidad, asegurar que NO tenga price
        if (isBoxItem && chosenSaleUnit === 'unit' && 'price' in itemToAdd) {
            logger.error('❌ ERROR CRÍTICO: itemToAdd tiene price cuando NO debería tenerlo (venta por unidad)');
            logger.error('❌ Objeto antes de eliminar price:', itemToAdd);
            delete itemToAdd.price;
            logger.debug('✅ price eliminado del objeto');
        }
        
        setInvoiceData({
            ...invoiceData,
            items: [...invoiceData.items, itemToAdd]
        });
        setCurrentItem({ id: '', quantity: 1 });
        setSaleUnit('unit');
    };

    const removeItem = useCallback((index) => {
        setInvoiceData(prev => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index)
        }));
    }, []);

    // Calcular el precio en tiempo real del producto seleccionado según saleUnit
    const currentItemPrice = useMemo(() => {
        if (!currentItem.id || itemType !== 'product') return null;
        
        const selectedProduct = inventory.find(i => i.id === currentItem.id);
        if (!selectedProduct) return null;
        
        const isBoxItem = selectedProduct.unit === 'Caja';
        const chosenSaleUnit = isBoxItem ? (saleUnit || 'box') : 'unit';
        
        if (isBoxItem && chosenSaleUnit === 'unit') {
            // VENTA POR UNIDAD: usar unit_price si está configurado, si no calcular con fórmula
            const priceValue = Number(selectedProduct.price || 0);
            const unitsPerBox = Number(selectedProduct.units_per_box || 1);
            
            // Verificar si unit_price está configurado y es válido
            const configuredUnitPrice = selectedProduct.unit_price !== null && 
                                       selectedProduct.unit_price !== undefined && 
                                       selectedProduct.unit_price !== '' &&
                                       Number(selectedProduct.unit_price) > 0
                ? Number(selectedProduct.unit_price)
                : null;
            
            if (priceValue > 0 && unitsPerBox > 0) {
                // Si unit_price está configurado, usarlo; si no, calcular con fórmula
                const unitPrice = configuredUnitPrice !== null
                    ? configuredUnitPrice
                    : (unitsPerBox > 1 ? (priceValue / unitsPerBox) : priceValue);
                
                logger.debug('💰 Precio calculado en tiempo real (Unidad):', {
                    producto: selectedProduct.name,
                    precioCaja: priceValue,
                    unidadesPorCaja: unitsPerBox,
                    unit_price_configurado: configuredUnitPrice,
                    usando_unit_price_configurado: configuredUnitPrice !== null,
                    formula: configuredUnitPrice !== null ? 'usando unit_price configurado' : `${priceValue} / ${unitsPerBox}`,
                    precioUnitario: unitPrice
                });
                return unitPrice;
            }
        } else if (isBoxItem && chosenSaleUnit === 'box') {
            // VENTA POR CAJA: usar precio completo
            return Number(selectedProduct.price || 0);
        } else {
            // Producto normal
            return Number(selectedProduct.price || selectedProduct.unit_price || 0);
        }
        
        return null;
    }, [currentItem.id, saleUnit, inventory, itemType]);
    
    // Memoizar cálculos de facturación para evitar recálculos innecesarios
    // Usar getItemUnitPrice que siempre funciona correctamente
    const subtotal = useMemo(() => {
        const total = invoiceData.items.reduce((sum, item) => {
            const unitPrice = getItemUnitPrice(item);
            const quantity = Number(item.quantity || 1);
            const itemTotal = unitPrice * quantity;
            
            // Log para debugging
            if (item.sale_unit === 'unit') {
                logger.debug('💰 Subtotal - Item por unidad:', {
                    nombre: item.name,
                    unit_price: item.unit_price,
                    unitPrice_usado: unitPrice,
                    quantity,
                    itemTotal
                });
            }
            
            return sum + itemTotal;
        }, 0);
        return total;
    }, [invoiceData.items, getItemUnitPrice]);
    
    const tax = useMemo(() => subtotal * 0.15, [subtotal]); // Ejemplo 15% IVA
    
    const total = useMemo(() => subtotal + tax, [subtotal, tax]);

    const generateInvoicePDF = (invoiceNumberOverride) => {
        const doc = new jsPDF();
        const selectedPatient = patients.find(p => p.id === invoiceData.patient_id);
        const invoiceNumber = invoiceNumberOverride || `FAC-${Date.now().toString().slice(-8)}`;
        const invoiceDate = formatDateDDMMYYYY(new Date());

        // Header con fondo de color
        doc.setFillColor(44, 110, 145); // Color primario Foxy
        doc.rect(0, 0, 210, 50, 'F');
        
        // Logo y nombre de la clínica
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(24);
        doc.setFont(undefined, 'bold');
        doc.text("FOXY VETERINARY", 20, 20);
        doc.setFontSize(12);
        doc.setFont(undefined, 'normal');
        doc.text("Centro Veterinario Integral", 20, 28);
        doc.text("Tel: (123) 456-7890 | Email: info@foxyvet.com", 20, 35);
        doc.text("Dirección: Calle Principal 123, Ciudad", 20, 42);

        // Número de factura y fecha (derecha)
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(`FACTURA #${invoiceNumber}`, 150, 20);
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        doc.text(`Fecha: ${invoiceDate}`, 150, 28);
        doc.text(`Método de Pago: ${invoiceData.payment_method}`, 150, 35);

        // Información del cliente
        let yPos = 60;
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text("DATOS DEL CLIENTE", 20, yPos);
        yPos += 8;
        
        doc.setFontSize(11);
        doc.setFont(undefined, 'normal');
        if (selectedPatient) {
            doc.text(`Paciente: ${selectedPatient.name}`, 20, yPos);
            yPos += 7;
            doc.text(`Especie: ${selectedPatient.species}`, 20, yPos);
            yPos += 7;
            if (selectedPatient.breed) {
                doc.text(`Raza: ${selectedPatient.breed}`, 20, yPos);
                yPos += 7;
            }
            doc.text(`Dueño: ${selectedPatient.owner_name}`, 20, yPos);
        } else {
            doc.text("Cliente: No especificado", 20, yPos);
        }

        // Línea separadora
        yPos += 10;
        doc.setDrawColor(200, 200, 200);
        doc.line(20, yPos, 190, yPos);
        yPos += 10;

        // Tabla de productos/servicios
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text("DETALLE DE PRODUCTOS Y SERVICIOS", 20, yPos);
        yPos += 8;

        // Encabezados de tabla
        doc.setFontSize(9);
        doc.setFont(undefined, 'bold');
        doc.setFillColor(240, 240, 240);
        doc.rect(20, yPos - 5, 170, 8, 'F');
        doc.text("Descripción", 22, yPos);
        doc.text("Cant.", 120, yPos);
        doc.text("Precio Unit.", 140, yPos);
        doc.text("Total", 175, yPos);
        yPos += 5;

        // Línea debajo de encabezados
        doc.setDrawColor(100, 100, 100);
        doc.line(20, yPos, 190, yPos);
        yPos += 8;

        // Items de la factura
        doc.setFont(undefined, 'normal');
        doc.setFontSize(9);
        invoiceData.items.forEach((item, index) => {
            if (yPos > 250) {
                doc.addPage();
                yPos = 20;
            }

            // Usar getItemUnitPrice para asegurar que siempre use el precio correcto
            const unitPrice = getItemUnitPrice(item);
            const qty = Number(item.quantity || 1);
            const itemTotal = (unitPrice * qty).toFixed(2);
            const label = item.display_name || item.name;
            const itemName = (label || '').length > 50 ? (label || '').substring(0, 47) + '...' : (label || '');

            doc.text(itemName, 22, yPos);
            doc.text(qty.toString(), 120, yPos);
            doc.text(`$${unitPrice.toFixed(2)}`, 140, yPos);
            doc.text(`$${itemTotal}`, 175, yPos);
            yPos += 7;
        });

        // Línea antes de totales
        yPos += 5;
        doc.setDrawColor(200, 200, 200);
        doc.line(20, yPos, 190, yPos);
        yPos += 10;

        // Totales (alineados a la derecha)
        const totalsX = 130;
        doc.setFontSize(10);
        doc.text("Subtotal:", totalsX, yPos);
        doc.text(`$${subtotal.toFixed(2)}`, 175, yPos);
        yPos += 8;

        doc.text("IVA (15%):", totalsX, yPos);
        doc.text(`$${tax.toFixed(2)}`, 175, yPos);
        yPos += 8;

        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.setFillColor(44, 110, 145);
        doc.setTextColor(255, 255, 255);
        doc.rect(totalsX - 5, yPos - 6, 75, 8, 'F');
        doc.text("TOTAL:", totalsX, yPos);
        doc.text(`$${total.toFixed(2)}`, 175, yPos);

        // Notas adicionales
        if (invoiceData.notes) {
            yPos += 15;
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(10);
            doc.setFont(undefined, 'bold');
            doc.text("NOTAS ADICIONALES:", 20, yPos);
            yPos += 7;
            doc.setFont(undefined, 'normal');
            const splitNotes = doc.splitTextToSize(invoiceData.notes, 170);
            doc.text(splitNotes, 20, yPos);
        }

        // Footer
        const pageHeight = doc.internal.pageSize.height;
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text("Gracias por su preferencia", 105, pageHeight - 20, { align: 'center' });
        doc.text("Esta factura es un documento válido para efectos fiscales", 105, pageHeight - 15, { align: 'center' });
        doc.text(`Factura generada el ${new Date().toLocaleString()}`, 105, pageHeight - 10, { align: 'center' });

        // Descargar el PDF
        const fileName = `Factura_${invoiceNumber}_${selectedPatient?.name || 'Cliente'}_${new Date().toISOString().split('T')[0]}.pdf`;
        doc.save(fileName);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (invoiceData.items.length === 0) {
            alert('Agrega al menos un producto o servicio.');
            return;
        }
        if (!invoiceData.patient_id) {
            alert('Selecciona un paciente.');
            return;
        }
        setSaving(true);
        
        try {
            const taxRate = 0.15;
            // Usar getItemUnitPrice que siempre funciona correctamente para venta por unidad
            const computedSubtotal = invoiceData.items.reduce((sum, item) => {
                const unitPrice = getItemUnitPrice(item);
                const quantity = Number(item.quantity || 1);
                return sum + (unitPrice * quantity);
            }, 0);
            const computedTax = computedSubtotal * taxRate;
            const computedTotal = computedSubtotal + computedTax;

            // Validar stock (solo productos con referencia a inventario)
            const productLines = invoiceData.items
                .map(it => ({
                    id: it.id || it.item_ref_id || null,
                    name: it.display_name || it.name || 'Producto',
                    qty: Number(it.quantity || 1),
                    type: it.item_type || 'product',
                    sale_unit: it.sale_unit || 'unit' // 'unit' | 'box'
                }))
                .filter(it => it.type === 'product' && it.id);

            const linesById = new Map();
            productLines.forEach(p => {
                const arr = linesById.get(p.id) || [];
                arr.push(p);
                linesById.set(p.id, arr);
            });

            let stockRows = [];
            let inventoryUpdatePlan = new Map(); // id -> { newStock, newLooseUnits }
            if (linesById.size > 0 && tenantId) {
                const ids = Array.from(linesById.keys());
                const { data: invRows, error: invErr } = await getTenantQuery('inventory', tenantId)
                    .select('id, name, stock, unit, units_per_box, loose_units, unit_price, price')
                    .in('id', ids);
                if (invErr) {
                    // Si falla con campos específicos, intentar con todos
                    const { data: invRowsFallback, error: invErrFallback } = await getTenantQuery('inventory', tenantId)
                        .select('id, name, stock, unit, units_per_box, loose_units, unit_price, price')
                        .in('id', ids);
                    if (invErrFallback) throw invErrFallback;
                    stockRows = invRowsFallback || [];
                } else {
                    stockRows = invRows || [];
                }

                const stockMap = new Map(stockRows.map(r => [r.id, r]));

                for (const [id, lines] of linesById.entries()) {
                    const row = stockMap.get(id);
                    const unit = row?.unit;
                    const stock = Number(row?.stock);
                    if (!Number.isFinite(stock)) continue; // si no hay stock numérico, no validamos

                    // Items normales (Unidad/Frasco/etc.): descontar directo de stock
                    if (unit !== 'Caja') {
                        const need = lines.reduce((sum, l) => sum + (Number(l.qty) || 1), 0);
                        if (stock - need < 0) {
                            throw new Error(`Stock insuficiente para "${row?.name || 'Producto'}". Disponible: ${stock}, requerido: ${need}`);
                        }
                        inventoryUpdatePlan.set(id, { newStock: stock - need, newLooseUnits: row?.loose_units ?? null });
                        continue;
                    }

                    // unit === 'Caja': soportar venta por caja o por unidad
                    // Normalizar units_per_box: asegurar que sea un número válido (mínimo 1)
                    let unitsPerBox = 1;
                    if (row?.units_per_box !== null && row?.units_per_box !== undefined && row?.units_per_box !== '') {
                        const parsed = Number(row.units_per_box);
                        unitsPerBox = (!isNaN(parsed) && parsed > 0) ? parsed : 1;
                    }
                    if (!Number.isFinite(unitsPerBox) || unitsPerBox < 1) {
                        throw new Error(`Configura "Unidades por Caja" para "${row?.name || 'Producto'}" (units_per_box).`);
                    }

                    const boxesNeeded = lines
                        .filter(l => l.sale_unit === 'box')
                        .reduce((sum, l) => sum + (Number(l.qty) || 1), 0);
                    const unitsNeeded = lines
                        .filter(l => l.sale_unit === 'unit')
                        .reduce((sum, l) => sum + (Number(l.qty) || 1), 0);

                    const loose = Number(row?.loose_units || 0);
                    let remainingLoose = loose;
                    let boxesToOpen = 0;

                    if (unitsNeeded > 0) {
                        if (remainingLoose >= unitsNeeded) {
                            remainingLoose -= unitsNeeded;
                        } else {
                            const missing = unitsNeeded - remainingLoose;
                            boxesToOpen = Math.ceil(missing / unitsPerBox);
                            remainingLoose = (remainingLoose + boxesToOpen * unitsPerBox) - unitsNeeded;
                        }
                    }

                    const totalBoxesRequired = boxesNeeded + boxesToOpen;
                    if (stock - totalBoxesRequired < 0) {
                        throw new Error(`Stock insuficiente para "${row?.name || 'Producto'}". Disponible: ${stock} cajas, requerido: ${totalBoxesRequired} cajas (incluye abrir cajas para unidades).`);
                    }

                    inventoryUpdatePlan.set(id, {
                        newStock: stock - totalBoxesRequired,
                        newLooseUnits: remainingLoose
                    });
                }
            }

            // Generar número de factura único (cliente-side)
            const invoiceNumber = `FAC-${Date.now().toString().slice(-8)}`;

            // 1) Guardar factura (cabecera)
            const { data: invoiceRow, error: invoiceErr } = await supabase
                .from('invoices')
                .insert([{
                    patient_id: invoiceData.patient_id,
                    invoice_number: invoiceNumber,
                    subtotal: Number(computedSubtotal.toFixed(2)),
                    tax: Number(computedTax.toFixed(2)),
                    total: Number(computedTotal.toFixed(2)),
                    tax_rate: taxRate,
                    payment_method: invoiceData.payment_method,
                    notes: invoiceData.notes || null
                }])
                .select('id, invoice_number')
                .single();

            if (invoiceErr) throw invoiceErr;

            // 2) Guardar items
            // Usar getItemUnitPrice para asegurar que siempre use el precio correcto
            const itemsToInsert = invoiceData.items.map((item) => {
                const qty = Number(item.quantity) || 1;
                const unitPrice = getItemUnitPrice(item); // Usar función mejorada
                const lineTotal = unitPrice * qty;
                return {
                    invoice_id: invoiceRow.id,
                    item_type: item.item_type || 'product',
                    item_ref_id: item.id || null,
                    item_name: item.display_name || item.name,
                    quantity: qty,
                    unit_price: Number(unitPrice.toFixed(2)),
                    line_total: Number(lineTotal.toFixed(2))
                };
            });

            const { error: itemsErr } = await supabase
                .from('invoice_items')
                .insert(itemsToInsert);

            if (itemsErr) throw itemsErr;

            // 3) Registrar la venta en la tabla de sales
            const totalItemsCount = invoiceData.items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
            const { error: salesErr } = await supabase
                .from('sales')
                .insert([{
                    invoice_id: invoiceRow.id,
                    patient_id: invoiceData.patient_id,
                    sale_date: new Date().toISOString().split('T')[0],
                    sale_time: new Date().toTimeString().split(' ')[0].substring(0, 8), // HH:MM:SS
                    invoice_number: invoiceNumber,
                    subtotal: Number(computedSubtotal.toFixed(2)),
                    tax: Number(computedTax.toFixed(2)),
                    total: Number(computedTotal.toFixed(2)),
                    payment_method: invoiceData.payment_method,
                    items_count: totalItemsCount
                }]);

            if (salesErr) {
                logger.error('Error registrando venta:', salesErr);
                // No bloqueamos la facturación si falla el registro de venta, pero lo registramos
            }

            // Descontar stock (después de guardar factura/items)
            if (inventoryUpdatePlan.size > 0) {
                for (const [id, plan] of inventoryUpdatePlan.entries()) {
                    const payload = { stock: plan.newStock };
                    // solo enviar loose_units si existe/si aplica
                    if (plan.newLooseUnits !== null && plan.newLooseUnits !== undefined) payload.loose_units = plan.newLooseUnits;
                    const { error: updErr } = await supabase
                        .from('inventory')
                        .update(payload)
                        .eq('id', id);
                    if (updErr) throw updErr;
                }
            }

            // Notificar a otros módulos (Inventario y Ventas) para refrescar
            window.dispatchEvent(new Event('foxy:inventory-changed'));
            window.dispatchEvent(new Event('foxy:sale-created'));
            
            // Generar y descargar el PDF
            generateInvoicePDF(invoiceRow.invoice_number);
            
            setSaving(false);
            // Marcar items pendientes como facturados si vienen de pending_invoice_items
            if (invoiceData.items && invoiceData.items.length > 0) {
                for (const item of invoiceData.items) {
                    // Si el item tiene un ID que indica que viene de pending_invoice_items
                    if (item.id && (item.id.startsWith('lab-test-') || item.id.startsWith('surgery-') || item.id.startsWith('vaccine-') || item.id.startsWith('deworming-'))) {
                        const pendingItemId = item.id.split('-').slice(2).join('-'); // Extraer el ID real
                        try {
                            await supabase
                                .from('pending_invoice_items')
                                .update({
                                    status: 'invoiced',
                                    invoiced_at: new Date().toISOString(),
                                    invoice_id: invoiceRow.id
                                })
                                .eq('id', pendingItemId);
                        } catch (pendingError) {
                            logger.error('Error marcando item pendiente como facturado:', pendingError);
                            // No bloqueamos la facturación si falla esto
                        }
                    }
                }
            }
            
            // Disparar evento para actualizar el historial de facturación
            window.dispatchEvent(new Event('foxy:invoice-created'));
            
            onSuccess();
            onClose();
            
            // Resetear el formulario
            setInvoiceData({
                patient_id: '',
                items: [],
                payment_method: 'Efectivo',
                notes: ''
            });
        } catch (error) {
            setSaving(false);
            showError('Error al generar la factura: ' + error.message);
        }
    };

    return (
        <div className="modal-overlay">
            <div ref={modalRef} className="modal-content invoice-modal foxy-glass">
                <div className="modal-header">
                    <h2><i className="fi fi-ts-file-invoice-dollar"></i> Generar Nueva Factura</h2>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <form onSubmit={handleSubmit} className="invoice-form">
                    <div className="invoice-top-section">
                        <div className="form-group">
                            <label><i className="fi fi-ts-user"></i> Seleccionar Paciente</label>
                            <FoxySelect
                                value={invoiceData.patient_id}
                                onChange={(val) => setInvoiceData({ ...invoiceData, patient_id: val })}
                                options={[
                                    { value: '', label: 'Seleccione un paciente...' },
                                    ...patients.map(p => ({ value: p.id, label: p.name }))
                                ]}
                            />
                        </div>
                    </div>

                    <div className="items-selector-section foxy-glass">
                        <h3><i className="fi fi-ts-shopping-cart"></i> Productos y Servicios</h3>
                        
                        {/* Selector de tipo de item */}
                        <div className="item-type-selector">
                            <button
                                type="button"
                                className={`type-selector-btn ${itemType === 'product' ? 'active' : ''}`}
                                onClick={() => {
                                    setItemType('product');
                                    setCurrentItem({ id: '', quantity: 1 });
                                }}
                            >
                                <i className="fi fi-ts-boxes"></i> Productos
                            </button>
                            <button
                                type="button"
                                className={`type-selector-btn ${itemType === 'service' ? 'active' : ''}`}
                                onClick={() => {
                                    setItemType('service');
                                    setCurrentItem({ id: '', quantity: 1 });
                                }}
                            >
                                <i className="fi fi-ts-stethoscope"></i> Servicios
                            </button>
                        </div>

                        <div className="item-input-row">
                            <div className="form-group fle-2">
                                <FoxySelect
                                    value={currentItem.id}
                                    onChange={(val) => {
                                        setCurrentItem({ ...currentItem, id: val });
                                        if (itemType === 'product') {
                                            const inv = inventory.find(i => i.id === val);
                                            if (inv?.unit === 'Caja') setSaleUnit('box');
                                            else setSaleUnit('unit');
                                        }
                                    }}
                                    options={[
                                        {
                                            value: '',
                                            label: itemType === 'product'
                                                ? 'Buscar producto en inventario...'
                                                : 'Buscar servicio...'
                                        },
                                        ...(itemType === 'product'
                                            ? inventory.map(i => ({
                                                value: i.id,
                                                label: i.name,
                                                sublabel: `$${Number(getUnitPrice(i)).toFixed(2)} · Stock: ${i.stock ?? '—'}`
                                            }))
                                            : services.map(s => ({
                                                value: s.id,
                                                label: s.name,
                                                sublabel: `$${Number(getUnitPrice(s)).toFixed(2)}${s.duration ? ` · ${s.duration} min` : ''}`
                                            })))
                                    ]}
                                />
                            </div>
                            {itemType === 'product' && (
                                <div className="form-group">
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="Cantidad"
                                        value={currentItem.quantity}
                                        onChange={(e) => setCurrentItem({ ...currentItem, quantity: parseInt(e.target.value) || 1 })}
                                    />
                                </div>
                            )}
                            {itemType === 'product' && (() => {
                                const inv = inventory.find(i => i.id === currentItem.id);
                                if (!inv || inv.unit !== 'Caja') return null;
                                return (
                                    <div className="form-group" style={{ minWidth: 140 }}>
                                        <FoxySelect
                                            value={saleUnit}
                                            onChange={(val) => {
                                                logger.debug('🔄 Cambio de saleUnit:', {
                                                    anterior: saleUnit,
                                                    nuevo: val,
                                                    producto: inv.name,
                                                    precioCaja: inv.price,
                                                    unidadesPorCaja: inv.units_per_box
                                                });
                                                setSaleUnit(val);
                                            }}
                                            options={[
                                                { value: 'box', label: 'Caja' },
                                                { value: 'unit', label: 'Unidad' }
                                            ]}
                                        />
                                    </div>
                                );
                            })()}
                            {itemType === 'service' && (
                                <div className="form-group">
                                    <input
                                        type="text"
                                        value="1"
                                        disabled
                                        style={{ opacity: 0.6, cursor: 'not-allowed' }}
                                        placeholder="Servicio"
                                    />
                                </div>
                            )}
                            {/* Mostrar precio calculado en tiempo real */}
                            {currentItemPrice !== null && currentItem.id && (
                                <div className="form-group" style={{ 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center',
                                    minWidth: 120,
                                    padding: '8px',
                                    backgroundColor: '#f0f8ff',
                                    borderRadius: '4px',
                                    border: '1px solid #4a90e2'
                                }}>
                                    <span style={{ 
                                        fontSize: '0.9rem', 
                                        fontWeight: 'bold',
                                        color: '#2c6e95'
                                    }}>
                                        {(() => {
                                            const inv = inventory.find(i => i.id === currentItem.id);
                                            const isBoxItem = inv?.unit === 'Caja';
                                            const chosenSaleUnit = isBoxItem ? (saleUnit || 'box') : 'unit';
                                            const total = currentItemPrice * (currentItem.quantity || 1);
                                            
                                            return (
                                                <>
                                                    <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>
                                                        {chosenSaleUnit === 'unit' ? 'Precio/Unidad:' : 'Precio/Caja:'}
                                                    </span>
                                                    <br />
                                                    <span style={{ fontSize: '1rem' }}>
                                                        ${currentItemPrice.toFixed(2)}
                                                    </span>
                                                    {currentItem.quantity > 1 && (
                                                        <>
                                                            <br />
                                                            <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                                                                Total: ${total.toFixed(2)}
                                                            </span>
                                                        </>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </span>
                                </div>
                            )}
                            <button type="button" className="btn-add-item" onClick={addItem}>
                                <i className="fi fi-ts-plus"></i> Añadir
                            </button>
                        </div>

                        <div className="selected-items-list">
                            {invoiceData.items.map((item, index) => (
                                <div key={index} className="invoice-item-row">
                                    <span className="item-name">
                                        {item.item_type === 'service' ? (
                                            <>
                                                <i className="fi fi-ts-stethoscope" style={{ marginRight: '5px', fontSize: '0.9rem' }}></i>
                                                {item.name}
                                                {item.quantity > 1 && ` x${item.quantity}`}
                                            </>
                                        ) : (
                                            <>
                                                <i className="fi fi-ts-boxes" style={{ marginRight: '5px', fontSize: '0.9rem' }}></i>
                                                {item.name} x{item.quantity}
                                            </>
                                        )}
                                    </span>
                                    <span className="item-price">
                                        {(() => {
                                            // Usar getItemUnitPrice que siempre funciona correctamente
                                            const unitPrice = getItemUnitPrice(item);
                                            const total = unitPrice * Number(item.quantity || 1);
                                            
                                            // Log para debugging
                                            if (item.sale_unit === 'unit') {
                                                logger.debug('💰 Precio mostrado (venta por unidad):', {
                                                    nombre: item.name,
                                                    unit_price: item.unit_price,
                                                    box_price: item.box_price,
                                                    units_per_box: item.units_per_box,
                                                    unitPrice_usado: unitPrice,
                                                    total
                                                });
                                            }
                                            
                                            return `$${total.toFixed(2)}`;
                                        })()}
                                    </span>
                                    <button type="button" className="btn-remove-item" onClick={() => removeItem(index)} title="Eliminar">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6"></polyline>
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                            <line x1="10" y1="11" x2="10" y2="17"></line>
                                            <line x1="14" y1="11" x2="14" y2="17"></line>
                                        </svg>
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="invoice-bottom-grid">
                        <div className="payment-notes">
                            <div className="form-group">
                                <label><i className="fi fi-ts-note"></i> Notas Adicionales</label>
                                <textarea
                                    placeholder="Observaciones de la factura..."
                                    value={invoiceData.notes}
                                    onChange={(e) => setInvoiceData({ ...invoiceData, notes: e.target.value })}
                                ></textarea>
                            </div>
                        </div>

                        <div className="totals-section foxy-glass">
                            <div className="total-row">
                                <span>Subtotal:</span>
                                <span>${subtotal.toFixed(2)}</span>
                            </div>
                            <div className="total-row">
                                <span>IVA (15%):</span>
                                <span>${tax.toFixed(2)}</span>
                            </div>
                            <div className="total-row grand-total">
                                <span>Total:</span>
                                <span>${total.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <div className="form-group" style={{ width: '100%', marginBottom: '1rem', padding: '0 1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}><i className="fi fi-ts-bank"></i> Método de Pago</label>
                            <FoxySelect
                                value={invoiceData.payment_method}
                                onChange={(val) => setInvoiceData({ ...invoiceData, payment_method: val })}
                                options={[
                                    { value: 'Efectivo', label: 'Efectivo' },
                                    { value: 'Tarjeta', label: 'Tarjeta' },
                                    { value: 'Transferencia', label: 'Transferencia' },
                                    { value: 'Sinpe', label: 'Sinpe' },
                                    { value: 'Crédito', label: 'Crédito' },
                                    { value: 'Tasa 0', label: 'Tasa 0' }
                                ]}
                                placeholder="Seleccionar método de pago"
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', width: '100%', padding: '0 1rem' }}>
                            <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
                            <button type="submit" className="btn-save-invoice" disabled={saving} style={{ flex: 1 }}>
                                {saving ? 'Procesando...' : <><i className="fi fi-ts-receipt"></i> Finalizar y Facturar</>}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateInvoiceModal;
