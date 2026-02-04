import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery, insertWithTenant, updateWithTenant, upsertWithTenant, deleteWithTenant, normalizeSupabaseResult } from '../lib/supabaseClient';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import FoxySelect from './ui/FoxySelect';
import { useToast } from '../contexts/ToastContext';
import { logger } from '../lib/logger';
import './CashClosing.css';

const CashClosing = () => {
    const { tenantId } = useTenant();
    const { showSuccess, showError } = useToast();
    const todayStr = new Date().toISOString().split('T')[0];
    const [selectedDate, setSelectedDate] = useState(todayStr);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [exporting, setExporting] = useState(null);

    // Estados básicos
    const [openingAmount, setOpeningAmount] = useState(0);
    const [countedCash, setCountedCash] = useState(0);
    const [notes, setNotes] = useState('');

    // Datos
    const [invoices, setInvoices] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [closings, setClosings] = useState([]);

    // Nuevo egreso
    const [newExpense, setNewExpense] = useState({
        category: 'General',
        description: '',
        amount: '',
        expense_type: 'Gasto'
    });

    const fetchAll = useCallback(async () => {
        if (!tenantId) return;
        
        try {
            setLoading(true);

            const start = new Date(`${selectedDate}T00:00:00.000`);
            const end = new Date(start);
            end.setDate(end.getDate() + 1);

            // Facturas del día
            const { data: invData, error: invError } = await getTenantQuery('invoices', tenantId)
                .select('id, patient_id, invoice_number, subtotal, tax, total, payment_method, notes, created_at')
                .gte('created_at', start.toISOString())
                .lt('created_at', end.toISOString())
                .order('created_at', { ascending: false });

            if (invError) throw invError;
            
            // Obtener información de pacientes por separado si es necesario
            if (invData && invData.length > 0) {
                const patientIds = [...new Set(invData.map(inv => inv.patient_id).filter(Boolean))];
                if (patientIds.length > 0) {
                    const { data: patientsData } = await getTenantQuery('patients', tenantId)
                        .select('id, name, owner_name')
                        .in('id', patientIds);
                    
                    const patientsMap = {};
                    if (patientsData) {
                        patientsData.forEach(p => {
                            patientsMap[p.id] = p;
                        });
                    }
                    
                    // Agregar información de pacientes a las facturas
                    const invoicesWithPatients = invData.map(inv => ({
                        ...inv,
                        patients: patientsMap[inv.patient_id] || null
                    }));
                    setInvoices(invoicesWithPatients);
                } else {
                    setInvoices(invData || []);
                }
            } else {
                setInvoices([]);
            }

            // Gastos del día
            const { data: expData, error: expError } = await getTenantQuery('expenses', tenantId)
                .select('id, description, amount, expense_date, created_at')
                .eq('expense_date', selectedDate)
                .order('created_at', { ascending: false });

            if (expError) throw expError;
            setExpenses(expData || []);

            // Cierre existente (tabla/columna no encontrada → tratar como sin cierre)
            const rawClosing = await getTenantQuery('cash_closings', tenantId)
                .select('*')
                .eq('closing_date', selectedDate)
                .maybeSingle();
            const { data: closingData, error: closingError } = normalizeSupabaseResult(rawClosing, null);

            if (closingError) {
                logger.error('Error cargando cierre:', closingError);
                throw closingError;
            }

            if (closingData) {
                setOpeningAmount(closingData.opening_amount || 0);
                setCountedCash(closingData.counted_cash || 0);
                setNotes(closingData.notes || '');
            } else {
                setOpeningAmount(0);
                setCountedCash(0);
                setNotes('');
            }

            // Historial de cierres (últimos 30 cierres)
            const { data: closingsData, error: closingsError } = await getTenantQuery('cash_closings', tenantId)
                .select('id, closing_date, opening_amount, counted_cash, notes, created_at')
                .order('closing_date', { ascending: false })
                .limit(30);

            if (closingsError) throw closingsError;
            setClosings(closingsData || []);
        } catch (error) {
            logger.error('Error cargando datos:', error);
            showError('Error cargando datos: ' + error.message);
        } finally {
            setLoading(false);
        }
    }, [selectedDate, tenantId]);

    useEffect(() => {
        if (tenantId) {
            fetchAll();
        }
    }, [tenantId, fetchAll]);

    // Calcular totales
    const totals = useMemo(() => {
        // Ingresos por método de pago
        const cashSales = invoices
            .filter(inv => inv.payment_method === 'Efectivo')
            .reduce((sum, inv) => sum + Number(inv.total || 0), 0);

        const cardSales = invoices
            .filter(inv => inv.payment_method === 'Tarjeta')
            .reduce((sum, inv) => sum + Number(inv.total || 0), 0);

        const transferSales = invoices
            .filter(inv => inv.payment_method === 'Transferencia')
            .reduce((sum, inv) => sum + Number(inv.total || 0), 0);

        const creditSales = invoices
            .filter(inv => inv.payment_method === 'Crédito')
            .reduce((sum, inv) => sum + Number(inv.total || 0), 0);

        const sinpeSales = invoices
            .filter(inv => inv.payment_method === 'Sinpe' || inv.payment_method === 'SINPE')
            .reduce((sum, inv) => sum + Number(inv.total || 0), 0);

        const tasa0Sales = invoices
            .filter(inv => inv.payment_method === 'Tasa 0')
            .reduce((sum, inv) => sum + Number(inv.total || 0), 0);

        const totalSales = invoices.reduce((sum, inv) => sum + Number(inv.total || 0), 0);
        const totalTax = invoices.reduce((sum, inv) => sum + Number(inv.tax || 0), 0);
        const totalExpenses = expenses.reduce((sum, exp) => sum + Number(exp.amount || 0), 0);

        // Total efectivo en caja = apertura + ventas en efectivo - gastos en efectivo
        const cashExpenses = expenses
            .filter(exp => exp.payment_method === 'Efectivo')
            .reduce((sum, exp) => sum + Number(exp.amount || 0), 0);

        const expectedCash = Number(openingAmount || 0) + cashSales - cashExpenses;
        // Diferencia = Total Efectivo en Caja - Efectivo Contado
        const diff = expectedCash - Number(countedCash || 0);

        return {
            cashSales,
            cardSales,
            transferSales,
            creditSales,
            sinpeSales,
            tasa0Sales,
            totalSales,
            totalTax,
            totalExpenses,
            expectedCash,
            diff
        };
    }, [invoices, expenses, openingAmount, countedCash]);

    const addExpense = async () => {
        if (!newExpense.description || !newExpense.amount) {
            alert('Completa la descripción y el monto del egreso');
            return;
        }

        const amount = Number(newExpense.amount);
        if (isNaN(amount) || amount <= 0) {
            showError('Ingresa un monto válido mayor a cero');
            return;
        }

        try {
            const expenseData = {
                expense_date: selectedDate,
                category: newExpense.category || 'General',
                description: newExpense.description.trim(),
                amount: amount,
                payment_method: 'Efectivo',
                expense_type: newExpense.expense_type || 'Gasto'
            };
            
            const { data, error } = await insertWithTenant('expenses', expenseData, tenantId);

            if (error) {
                logger.error('Error insertando egreso:', error);
                throw error;
            }

            // Limpiar formulario
            setNewExpense({ category: 'General', description: '', amount: '', expense_type: 'Gasto' });
            
            // Actualizar lista de egresos inmediatamente
            setExpenses(prev => [data, ...prev]);
            
            alert('Egreso agregado exitosamente');
        } catch (error) {
            logger.error('Error agregando egreso:', error);
            showError('Error agregando egreso: ' + (error.message || 'Error desconocido'));
        }
    };

    const deleteExpense = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar este egreso? Esta acción no se puede deshacer.')) return;

        try {
            const { error } = await deleteWithTenant('expenses', id, tenantId);

            if (error) {
                logger.error('Error eliminando egreso:', error);
                throw error;
            }
            
            // Actualizar lista inmediatamente
            setExpenses(prev => prev.filter(exp => exp.id !== id));
            
            alert('Egreso eliminado exitosamente');
        } catch (error) {
            logger.error('Error eliminando egreso:', error);
            showError('Error eliminando egreso: ' + (error.message || 'Error desconocido'));
        }
    };

    const saveClosing = async () => {
        setSaving(true);
        try {
            const paymentsByMethod = {
                'Efectivo': totals.cashSales,
                'Tarjeta': totals.cardSales,
                'Transferencia': totals.transferSales,
                'Crédito': totals.creditSales,
                'Sinpe': totals.sinpeSales,
                'Tasa 0': totals.tasa0Sales
            };

            const payload = {
                closing_date: selectedDate,
                opening_amount: Number(Number(openingAmount || 0).toFixed(2)),
                total_sales: Number(Number(totals.totalSales || 0).toFixed(2)),
                total_tax: Number(Number(totals.totalTax || 0).toFixed(2)),
                total_expenses: Number(Number(totals.totalExpenses || 0).toFixed(2)),
                payments_by_method: paymentsByMethod,
                expected_cash: Number(Number(totals.expectedCash || 0).toFixed(2)),
                counted_cash: Number(Number(countedCash || 0).toFixed(2)),
                difference: Number(Number(totals.diff || 0).toFixed(2)),
                notes: notes || null
            };

            const { data, error } = await upsertWithTenant('cash_closings', payload, 'closing_date,tenant_id', tenantId);

            if (error) throw error;

            setClosings(prev => {
                const without = prev.filter(c => c.closing_date !== selectedDate);
                return [data, ...without].slice(0, 30);
            });

            alert('Cierre de caja guardado exitosamente.');
        } catch (error) {
            showError('Error guardando cierre: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    const exportPDF = () => {
        setExporting('PDF');
        const doc = new jsPDF();
        let y = 20;

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text('CIERRE DE CAJA', 105, y, { align: 'center' });
        y += 8;

        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        doc.text(`Fecha: ${formatDateDDMMYYYY(selectedDate)}`, 20, y);
        y += 10;

        // Ingresos
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text('INGRESOS', 20, y);
        y += 8;
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        doc.text(`Efectivo: $${totals.cashSales.toFixed(2)}`, 25, y); y += 6;
        doc.text(`Tarjeta: $${totals.cardSales.toFixed(2)}`, 25, y); y += 6;
        doc.text(`Transferencia: $${totals.transferSales.toFixed(2)}`, 25, y); y += 6;
        doc.text(`Crédito: $${totals.creditSales.toFixed(2)}`, 25, y); y += 6;
        doc.text(`Sinpe: $${totals.sinpeSales.toFixed(2)}`, 25, y); y += 6;
        doc.text(`Tasa 0: $${totals.tasa0Sales.toFixed(2)}`, 25, y); y += 6;
        doc.setFont(undefined, 'bold');
        doc.text(`Total Ingresos: $${totals.totalSales.toFixed(2)}`, 25, y); y += 10;

        // Egresos
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text('EGRESOS', 20, y);
        y += 8;
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        expenses.forEach(exp => {
            doc.text(`${exp.description}: $${Number(exp.amount).toFixed(2)} (${exp.expense_type})`, 25, y);
            y += 6;
        });
        doc.setFont(undefined, 'bold');
        doc.text(`Total Egresos: $${totals.totalExpenses.toFixed(2)}`, 25, y); y += 10;

        // Diferencia
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text('DIFERENCIA', 20, y);
        y += 8;
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        doc.text(`Efectivo esperado: $${totals.expectedCash.toFixed(2)}`, 25, y); y += 6;
        doc.text(`Efectivo contado: $${Number(countedCash || 0).toFixed(2)}`, 25, y); y += 6;
        doc.setFont(undefined, 'bold');
        doc.text(`Diferencia: $${totals.diff.toFixed(2)}`, 25, y); y += 10;

        // Facturas
        if (invoices.length > 0) {
            doc.setFontSize(12);
            doc.setFont(undefined, 'bold');
            doc.text('FACTURAS DEL DÍA', 20, y);
            y += 8;
            doc.setFont(undefined, 'normal');
            doc.setFontSize(9);
            invoices.forEach(inv => {
                const patientName = inv.patients?.name || 'N/A';
                doc.text(`#${inv.invoice_number} - ${patientName} - $${Number(inv.total).toFixed(2)} (${inv.payment_method})`, 25, y);
                y += 5;
                if (y > 280) {
                    doc.addPage();
                    y = 20;
                }
            });
        }

        if (notes) {
            y += 5;
            doc.setFontSize(12);
            doc.setFont(undefined, 'bold');
            doc.text('NOTAS', 20, y); y += 6;
            doc.setFont(undefined, 'normal');
            doc.setFontSize(9);
            const split = doc.splitTextToSize(notes, 170);
            doc.text(split, 20, y);
        }

        doc.save(`CierreCaja_${selectedDate}.pdf`);
        setExporting(null);
    };

    if (loading) {
        return (
            <div className="cashclosing-container">
                <div className="loading">Cargando...</div>
            </div>
        );
    }

    // Calcular estilos dinámicos para la sección de diferencias
    const getDiffColors = () => {
        if (totals.diff === 0) {
            return {
                borderColor: '#2e7d32', // Verde
                background: 'rgba(46, 125, 50, 0.1)',
                textColor: '#2e7d32'
            };
        } else if (totals.diff > 0) {
            return {
                borderColor: '#2196f3', // Azul (diferencia positiva)
                background: 'rgba(33, 150, 243, 0.1)',
                textColor: '#2196f3'
            };
        } else {
            return {
                borderColor: '#c62828', // Rojo (diferencia negativa)
                background: 'rgba(198, 40, 40, 0.1)',
                textColor: '#c62828'
            };
        }
    };
    
    const diffColors = getDiffColors();

    return (
        <div className="cashclosing-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Cierre de Caja</h1>
                    <p>Resumen diario de ingresos, egresos y diferencia de efectivo.</p>
                </div>
                <div className="header-actions">
                    <button 
                        className="btn-secondary export-btn" 
                        onClick={exportPDF} 
                        disabled={exporting === 'PDF'}
                        title={exporting === 'PDF' ? 'Generando PDF...' : 'Exportar PDF'}
                    >
                        {exporting === 'PDF' ? (
                            <i className="fi fi-ts-spinner"></i>
                        ) : (
                            <i className="fi fi-ts-file-pdf"></i>
                        )}
                    </button>
                    <button 
                        className="btn-action-main save-btn" 
                        onClick={saveClosing} 
                        disabled={saving}
                        title={saving ? 'Guardando...' : 'Guardar Cierre'}
                    >
                        {saving ? (
                            <i className="fi fi-ts-spinner"></i>
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '18px', height: '18px' }}>
                                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                                <polyline points="17 21 17 13 7 13 7 21"></polyline>
                                <polyline points="7 3 7 8 15 8"></polyline>
                            </svg>
                        )}
                    </button>
                </div>
            </header>

            {/* Fecha de cierre */}
            <div className="cashclosing-panel foxy-glass" style={{ marginBottom: '1.5rem' }}>
                <div className="form-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <div className="form-group">
                        <label><i className="fi fi-ts-calendar"></i> Fecha de Cierre</label>
                        <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
                    </div>
                    <div className="form-group">
                        <label>Apertura de Caja ($)</label>
                        <input type="number" step="0.01" value={openingAmount} onChange={(e) => setOpeningAmount(e.target.value)} />
                    </div>
                    <div className="form-group">
                        <label>Efectivo Contado ($)</label>
                        <input type="number" step="0.01" value={countedCash} onChange={(e) => setCountedCash(e.target.value)} />
                    </div>
                </div>
            </div>

            <div className="cashclosing-grid">
                {/* Ingresos por método de pago */}
                <div className="cashclosing-panel foxy-glass">
                    <div className="panel-title">
                        <h3><i className="fi fi-ts-arrow-down" style={{ color: '#2e7d32' }}></i> Ingresos</h3>
                    </div>
                    <div className="method-list">
                        <div className="method-row">
                            <span className="method-name">Efectivo</span>
                            <span className="method-value">${totals.cashSales.toFixed(2)}</span>
                        </div>
                        <div className="method-row">
                            <span className="method-name">Tarjeta</span>
                            <span className="method-value">${totals.cardSales.toFixed(2)}</span>
                        </div>
                        <div className="method-row">
                            <span className="method-name">Transferencia</span>
                            <span className="method-value">${totals.transferSales.toFixed(2)}</span>
                        </div>
                        <div className="method-row">
                            <span className="method-name">Crédito</span>
                            <span className="method-value">${totals.creditSales.toFixed(2)}</span>
                        </div>
                        <div className="method-row">
                            <span className="method-name">Sinpe</span>
                            <span className="method-value">${totals.sinpeSales.toFixed(2)}</span>
                        </div>
                        <div className="method-row">
                            <span className="method-name">Tasa 0</span>
                            <span className="method-value">${totals.tasa0Sales.toFixed(2)}</span>
                        </div>
                        <div className="method-row" style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(0,0,0,0.1)', fontWeight: 700 }}>
                            <span className="method-name">Total Ingresos</span>
                            <span className="method-value" style={{ color: '#2e7d32', fontSize: '1.1rem' }}>${totals.totalSales.toFixed(2)}</span>
                        </div>
                    </div>
                </div>

                {/* Egresos */}
                <div className="cashclosing-panel foxy-glass">
                    <div className="panel-title">
                        <h3><i className="fi fi-ts-arrow-up" style={{ color: '#c62828' }}></i> Egresos</h3>
                    </div>

                    {/* Formulario para agregar egreso */}
                    <div style={{ marginBottom: '1rem', padding: '1rem', background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
                        <div className="form-row" style={{ gridTemplateColumns: '1fr 2fr 1fr auto' }}>
                            <FoxySelect
                                value={newExpense.expense_type}
                                onChange={(val) => setNewExpense({ ...newExpense, expense_type: val })}
                                options={[
                                    { value: 'Gasto', label: 'Gasto' },
                                    { value: 'Retiro', label: 'Retiro' },
                                    { value: 'Devolución', label: 'Devolución' },
                                    { value: 'Ajuste', label: 'Ajuste' }
                                ]}
                                placeholder="Tipo"
                            />
                            <input
                                type="text"
                                placeholder="Descripción"
                                value={newExpense.description}
                                onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                            />
                            <input
                                type="number"
                                step="0.01"
                                placeholder="Monto"
                                value={newExpense.amount}
                                onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                            />
                            <button 
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    addExpense();
                                }}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '0.5rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'all 0.3s ease',
                                    minWidth: '40px',
                                    minHeight: '40px'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.querySelector('svg').style.stroke = '#235d7a';
                                    e.currentTarget.style.transform = 'scale(1.15)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.querySelector('svg').style.stroke = '#2C6E91';
                                    e.currentTarget.style.transform = 'scale(1)';
                                }}
                                title="Agregar egreso"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                </svg>
                            </button>
                        </div>
                    </div>

                    {/* Lista de egresos */}
                    <div className="expenses-list">
                        {expenses.length === 0 ? (
                            <p style={{ textAlign: 'center', opacity: 0.6, padding: '1rem' }}>No hay egresos registrados</p>
                        ) : (
                            expenses.map(exp => (
                                <div key={exp.id} className="expense-item">
                                    <div>
                                        <strong>{exp.description}</strong>
                                        <span className="expense-type" style={{
                                            background: exp.expense_type === 'Gasto' ? 'rgba(198, 40, 40, 0.1)' :
                                                       exp.expense_type === 'Retiro' ? 'rgba(255, 152, 0, 0.1)' :
                                                       exp.expense_type === 'Devolución' ? 'rgba(33, 150, 243, 0.1)' :
                                                       'rgba(156, 39, 176, 0.1)',
                                            color: exp.expense_type === 'Gasto' ? '#c62828' :
                                                   exp.expense_type === 'Retiro' ? '#ff9800' :
                                                   exp.expense_type === 'Devolución' ? '#2196f3' :
                                                   '#9c27b0',
                                            padding: '0.25rem 0.5rem',
                                            borderRadius: '4px',
                                            fontSize: '0.75rem',
                                            marginLeft: '0.5rem'
                                        }}>
                                            {exp.expense_type}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                        <span style={{ fontWeight: 700, color: '#c62828', fontSize: '1rem' }}>${Number(exp.amount).toFixed(2)}</span>
                                        <button
                                            onClick={() => deleteExpense(exp.id)}
                                            type="button"
                                            style={{ 
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer', 
                                                padding: '0.5rem',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                transition: 'all 0.3s ease',
                                                minWidth: '35px',
                                                minHeight: '35px'
                                            }}
                                            onMouseEnter={(e) => {
                                                e.currentTarget.querySelector('svg').style.stroke = '#d32f2f';
                                                e.currentTarget.style.transform = 'scale(1.15)';
                                            }}
                                            onMouseLeave={(e) => {
                                                e.currentTarget.querySelector('svg').style.stroke = '#c62828';
                                                e.currentTarget.style.transform = 'scale(1)';
                                            }}
                                            title="Eliminar egreso"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                        {expenses.length > 0 && (
                            <div className="expense-item" style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(0,0,0,0.1)', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                                <span>Total Egresos</span>
                                <span style={{ color: '#c62828', fontSize: '1.1rem' }}>${totals.totalExpenses.toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Diferencia */}
            <div className="cashclosing-panel foxy-glass" style={{ marginTop: '1.5rem' }}>
                <div style={{
                    padding: '1.5rem',
                    background: diffColors.background,
                    borderRadius: '12px',
                    border: `2px solid ${diffColors.borderColor}`,
                    textAlign: 'center'
                }}>
                    <div style={{ marginBottom: '1rem' }}>
                        <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>Total Efectivo en Caja: </span>
                        <strong style={{ fontSize: '1.1rem' }}>${totals.expectedCash.toFixed(2)}</strong>
                    </div>
                    <div style={{ marginBottom: '1rem' }}>
                        <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>Efectivo Contado: </span>
                        <strong style={{ fontSize: '1.1rem' }}>${Number(countedCash || 0).toFixed(2)}</strong>
                    </div>
                    <div>
                        <span style={{ fontSize: '1rem', fontWeight: 600 }}>Diferencia: </span>
                        <strong style={{
                            fontSize: '1.5rem',
                            color: diffColors.textColor
                        }}>
                            ${totals.diff.toFixed(2)}
                        </strong>
                    </div>
                </div>
            </div>

            {/* Facturas del día */}
            <div className="cashclosing-panel foxy-glass" style={{ marginTop: '1.5rem' }}>
                <div className="panel-title">
                    <h3><i className="fi fi-ts-file-invoice"></i> Facturas del Día ({invoices.length})</h3>
                </div>
                {invoices.length === 0 ? (
                    <p style={{ textAlign: 'center', opacity: 0.6, padding: '2rem' }}>No hay facturas para esta fecha</p>
                ) : (
                    <div className="invoices-table-wrapper">
                        <table className="invoices-table">
                            <thead>
                                <tr>
                                    <th># Factura</th>
                                    <th>Paciente</th>
                                    <th>Dueño</th>
                                    <th>Método de Pago</th>
                                    <th>Subtotal</th>
                                    <th>IVA</th>
                                    <th>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoices.map(inv => (
                                    <tr key={inv.id}>
                                        <td>{inv.invoice_number}</td>
                                        <td>{inv.patients?.name || 'N/A'}</td>
                                        <td>{inv.patients?.owner_name || 'N/A'}</td>
                                        <td>
                                            <span style={{
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.85rem',
                                                background: inv.payment_method === 'Efectivo' ? 'rgba(46, 125, 50, 0.1)' :
                                                           inv.payment_method === 'Tarjeta' ? 'rgba(33, 150, 243, 0.1)' :
                                                           inv.payment_method === 'Transferencia' ? 'rgba(156, 39, 176, 0.1)' :
                                                           inv.payment_method === 'Crédito' ? 'rgba(255, 152, 0, 0.1)' :
                                                           inv.payment_method === 'Sinpe' ? 'rgba(0, 188, 212, 0.1)' :
                                                           inv.payment_method === 'Tasa 0' ? 'rgba(121, 85, 72, 0.1)' :
                                                           'rgba(0, 0, 0, 0.1)',
                                                color: inv.payment_method === 'Efectivo' ? '#2e7d32' :
                                                       inv.payment_method === 'Tarjeta' ? '#2196f3' :
                                                       inv.payment_method === 'Transferencia' ? '#9c27b0' :
                                                       inv.payment_method === 'Crédito' ? '#ff9800' :
                                                       inv.payment_method === 'Sinpe' ? '#00bcd4' :
                                                       inv.payment_method === 'Tasa 0' ? '#795548' :
                                                       '#000'
                                            }}>
                                                {inv.payment_method}
                                            </span>
                                        </td>
                                        <td>${Number(inv.subtotal || 0).toFixed(2)}</td>
                                        <td>${Number(inv.tax || 0).toFixed(2)}</td>
                                        <td><strong>${Number(inv.total || 0).toFixed(2)}</strong></td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan="4"><strong>Total</strong></td>
                                    <td><strong>${invoices.reduce((sum, inv) => sum + Number(inv.subtotal || 0), 0).toFixed(2)}</strong></td>
                                    <td><strong>${invoices.reduce((sum, inv) => sum + Number(inv.tax || 0), 0).toFixed(2)}</strong></td>
                                    <td><strong>${totals.totalSales.toFixed(2)}</strong></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}
            </div>

            {/* Notas */}
            <div className="cashclosing-panel foxy-glass" style={{ marginTop: '1.5rem' }}>
                <div className="notes-block">
                    <label>Notas</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observaciones adicionales del cierre..." rows="3" />
                </div>
            </div>

            {/* Historial de cierres */}
            {closings.length > 0 && (
                <div className="cashclosing-panel foxy-glass" style={{ marginTop: '1.5rem' }}>
                    <div className="panel-title">
                        <h3><i className="fi fi-ts-history"></i> Historial de Cierres</h3>
                    </div>
                    <div className="invoices-table-wrapper">
                        <table className="invoices-table">
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Ingresos</th>
                                    <th>Egresos</th>
                                    <th>Total Efectivo en Caja</th>
                                    <th>Efectivo Contado</th>
                                    <th>Diferencia</th>
                                </tr>
                            </thead>
                            <tbody>
                                {closings.map(c => (
                                    <tr key={c.id} onClick={() => setSelectedDate(c.closing_date)} style={{ cursor: 'pointer' }}>
                                        <td>{formatDateDDMMYYYY(c.closing_date)}</td>
                                        <td>${Number(c.total_sales || 0).toFixed(2)}</td>
                                        <td>${Number(c.total_expenses || 0).toFixed(2)}</td>
                                        <td>${Number(c.expected_cash || 0).toFixed(2)}</td>
                                        <td>${Number(c.counted_cash || 0).toFixed(2)}</td>
                                        <td style={{
                                            color: Number(c.difference || 0) === 0 ? '#2e7d32' : 
                                                  Number(c.difference || 0) > 0 ? '#2196f3' : '#c62828',
                                            fontWeight: 700
                                        }}>
                                            ${Number(c.difference || 0).toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CashClosing;
