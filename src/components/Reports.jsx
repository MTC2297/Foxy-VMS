import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery } from '../lib/supabaseClient';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import CreateInvoiceModal from './CreateInvoiceModal';
import FinancialChart from './FinancialChart';
import SpeciesChart from './SpeciesChart';
import ServicesChart from './ui/ServicesChart';
import { logger } from '../lib/logger';
import './Reports.css';

const Reports = () => {
    const { tenantId } = useTenant();
    const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
    const [exporting, setExporting] = useState(null); // 'PDF', 'Excel', or null
    const [sales, setSales] = useState([]);
    const [loading, setLoading] = useState(true);
    const [kpis, setKpis] = useState([
        { label: 'Ingresos Totales', value: '$0.00', trend: '+0%', color: 'var(--primary-color)', icon: 'fi-ts-usd-square' },
        { label: 'Citas Realizadas', value: '0', trend: '+0%', color: 'var(--primary-color)', icon: 'fi-ts-calendar-clock' },
        { label: 'Ticket Promedio', value: '$0.00', trend: '+0%', color: 'var(--secondary-color)', icon: 'fi-ts-file-invoice' },
        { label: 'Nuevas Mascotas', value: '0', trend: '+0%', color: 'var(--primary-color)', icon: 'fi-ts-circle-user' },
    ]);
    
    // Nuevos KPIs operativos
    const [operationalKpis, setOperationalKpis] = useState([
        { label: 'Tasa de Asistencia', value: '0%', insight: '', color: '#4CAF50', icon: 'fi-ts-calendar-check' },
        { label: 'Clientes Recurrentes', value: '0%', insight: '', color: '#FF9800', icon: 'fi-ts-users' },
    ]);
    
    // KPI de Servicios Más Vendidos (se mostrará dentro del gráfico)
    const [topServiceKpi, setTopServiceKpi] = useState({ value: 'N/A', insight: '' });
    
    // Datos para gráficos y métricas
    const [topServices, setTopServices] = useState([]);
    const [ageDistribution, setAgeDistribution] = useState([]);
    const [topBreeds, setTopBreeds] = useState([]);
    const [upcomingVaccines, setUpcomingVaccines] = useState([]);
    const [speciesDistribution, setSpeciesDistribution] = useState({ dogs: 0, cats: 0, others: 0 });
    const [isVaccinesModalOpen, setIsVaccinesModalOpen] = useState(false);

    // Cargar ventas desde la base de datos
    useEffect(() => {
        if (tenantId) {
        fetchSales();
        }
        
        // Escuchar eventos de nuevas facturas
        const handleInvoiceCreated = () => {
            if (tenantId) {
            fetchSales();
            }
        };
        
        window.addEventListener('foxy:invoice-created', handleInvoiceCreated);
        return () => {
            window.removeEventListener('foxy:invoice-created', handleInvoiceCreated);
        };
    }, [tenantId]);

    const fetchSales = async () => {
        if (!tenantId) return;
        
        try {
            setLoading(true);
            
            // Cargar facturas con información del paciente (optimizado: solo campos necesarios)
            const { data: invoicesData, error } = await getTenantQuery('invoices', tenantId)
                .select(`
                    id,
                    patient_id,
                    invoice_number,
                    subtotal,
                    tax,
                    total,
                    payment_method,
                    notes,
                    created_at,
                    patients:patient_id (
                        name,
                        owner_name
                    )
                `)
                .order('created_at', { ascending: false })
                .limit(100); // Últimas 100 facturas

            if (error) throw error;
            
            // Cargar datos adicionales para métricas (todas basadas en facturas)
            await Promise.all([
                fetchAppointmentMetrics(invoicesData),
                fetchServiceMetrics(),
                fetchCustomerMetrics(),
                fetchPetMetrics()
            ]);
            
            // Cargar datos del gráfico después de obtener las facturas
            await fetchFinancialChartData();

            // Cargar items de factura para obtener el concepto
            const invoicesWithItems = await Promise.all(
                (invoicesData || []).map(async (invoice) => {
                    const { data: items } = await getTenantQuery('invoice_items', tenantId)
                        .select('item_name, quantity')
                        .eq('invoice_id', invoice.id)
                        .limit(3); // Primeros 3 items para el concepto

                    const concept = items && items.length > 0
                        ? items.map(i => `${i.item_name}${i.quantity > 1 ? ` (x${i.quantity})` : ''}`).join(', ')
                        : 'Varios productos';

                    return {
                        ...invoice,
                        paciente: invoice.patients?.name || 'N/A',
                        concepto: concept,
                        fecha: formatDateDDMMYYYY(invoice.created_at),
                        monto: `$${Number(invoice.total || 0).toFixed(2)}`,
                        subtotal: invoice.subtotal || 0,
                        tax: invoice.tax || 0,
                        payment_method: invoice.payment_method || 'N/A',
                        invoice_number: invoice.invoice_number || ''
                    };
                })
            );

            setSales(invoicesWithItems);

            // Calcular KPIs basados en facturas del mes actual
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const monthInvoices = invoicesData?.filter(inv => new Date(inv.created_at) >= startOfMonth) || [];
            
            const totalSales = monthInvoices.reduce((sum, inv) => sum + Number(inv.total || 0), 0);
            const avgTicket = monthInvoices.length > 0 ? totalSales / monthInvoices.length : 0;
            
            // Cargar citas del mes actual para el KPI de "Citas Realizadas"
            const { data: monthAppointments } = await getTenantQuery('appointments', tenantId)
                .select('status, date')
                .gte('date', startOfMonth.toISOString().split('T')[0])
                .lte('date', now.toISOString().split('T')[0]);
            
            const completedAppointments = monthAppointments?.filter(apt => apt.status === 'Completada').length || 0;
            
            setKpis([
                { 
                    label: 'Ingresos Totales', 
                    value: `$${totalSales.toFixed(2)}`, 
                    trend: '+0%', 
                    color: 'var(--primary-color)', 
                    icon: 'fi-ts-usd-square' 
                },
                { 
                    label: 'Citas Realizadas', 
                    value: String(completedAppointments), 
                    trend: '+0%', 
                    color: 'var(--primary-color)', 
                    icon: 'fi-ts-calendar-clock' 
                },
                { 
                    label: 'Ticket Promedio', 
                    value: `$${avgTicket.toFixed(2)}`, 
                    trend: '+0%', 
                    color: 'var(--secondary-color)', 
                    icon: 'fi-ts-file-invoice' 
                },
                { 
                    label: 'Total Ventas', 
                    value: String(monthInvoices.length), 
                    trend: '+0%', 
                    color: 'var(--primary-color)', 
                    icon: 'fi-ts-circle-user' 
                },
            ]);

            setLoading(false);
        } catch (error) {
            logger.error('Error cargando facturas:', error);
            setLoading(false);
        }
    };

    // Calcular métricas de citas (tasa de asistencia) usando datos de agenda
    const fetchAppointmentMetrics = async (invoicesData) => {
        try {
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            
            // Obtener todas las citas del mes actual desde la tabla appointments
            const { data: appointments, error } = await getTenantQuery('appointments', tenantId)
                .select('status, date')
                .gte('date', startOfMonth.toISOString().split('T')[0])
                .lte('date', now.toISOString().split('T')[0]);

            if (error) throw error;

            const total = appointments?.length || 0;
            const canceled = appointments?.filter(a => a.status === 'Cancelada').length || 0;
            const completed = appointments?.filter(a => a.status === 'Completada').length || 0;
            const pending = appointments?.filter(a => a.status === 'Pendiente' || a.status === 'Confirmada').length || 0;
            
            // Considerar "no-show" como canceladas o pendientes que ya pasaron su fecha
            const today = now.toISOString().split('T')[0];
            const pastPending = appointments?.filter(a => 
                (a.status === 'Pendiente' || a.status === 'Confirmada') && 
                a.date < today
            ).length || 0;
            
            const noShow = canceled + pastPending;
            const attended = completed;
            
            // Tasa de asistencia: citas completadas / (total - pendientes futuros)
            const futurePending = pending - pastPending;
            const processedTotal = total - futurePending; // Excluir citas futuras pendientes
            const attendanceRate = processedTotal > 0 ? ((attended / processedTotal) * 100) : 0;
            const noShowRate = processedTotal > 0 ? ((noShow / processedTotal) * 100) : 0;
            
            // Calcular ticket promedio real desde facturas del mes para estimar pérdidas
            const monthInvoices = invoicesData?.filter(inv => new Date(inv.created_at) >= startOfMonth) || [];
            const totalRevenue = monthInvoices.reduce((sum, inv) => sum + Number(inv.total || 0), 0);
            const avgTicket = monthInvoices.length > 0 ? totalRevenue / monthInvoices.length : 0;
            
            // Calcular pérdida estimada usando ticket promedio real
            const lostRevenue = noShow * avgTicket;

            setOperationalKpis(prev => prev.map(kpi => 
                kpi.label === 'Tasa de Asistencia' 
                    ? { 
                        ...kpi, 
                        value: `${attendanceRate.toFixed(1)}%`,
                        insight: lostRevenue > 0 ? `Perdiste $${lostRevenue.toFixed(2)} por ${noShow} inasistencias este mes` : 
                                noShow > 0 ? `${noShow} inasistencias registradas` : 'Sin pérdidas por inasistencias'
                    }
                    : kpi
            ));
        } catch (error) {
            logger.error('Error calculando métricas de citas:', error);
        }
    };

    // Calcular servicios más vendidos
    const fetchServiceMetrics = async () => {
        try {
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            
            // Obtener items de factura del mes actual
            const { data: invoices, error: invoicesError } = await getTenantQuery('invoices', tenantId)
                .select('id')
                .gte('created_at', startOfMonth.toISOString());

            if (invoicesError) throw invoicesError;

            const invoiceIds = invoices?.map(i => i.id) || [];
            
            if (invoiceIds.length === 0) {
                setTopServices([]);
                setOperationalKpis(prev => prev.map(kpi => 
                    kpi.label === 'Servicios Más Vendidos' 
                        ? { ...kpi, value: 'Sin datos', insight: 'No hay ventas este mes' }
                        : kpi
                ));
                return;
            }

            const { data: items, error: itemsError } = await getTenantQuery('invoice_items', tenantId)
                .select('item_name, item_type, quantity')
                .in('invoice_id', invoiceIds)
                .eq('item_type', 'service');

            if (itemsError) throw itemsError;

            // Agrupar por nombre de servicio
            const serviceCounts = {};
            items?.forEach(item => {
                const name = item.item_name.replace(/^Servicio: /, ''); // Limpiar prefijo si existe
                serviceCounts[name] = (serviceCounts[name] || 0) + (item.quantity || 1);
            });

            const totalServices = Object.values(serviceCounts).reduce((sum, count) => sum + count, 0);
            
            // Convertir a array y calcular porcentajes
            const servicesArray = Object.entries(serviceCounts)
                .map(([name, count]) => ({
                    name,
                    count,
                    percentage: totalServices > 0 ? (count / totalServices) * 100 : 0
                }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5); // Exactamente los top 5 servicios más vendidos

            setTopServices(servicesArray);

            const topService = servicesArray[0];
            setTopServiceKpi({
                value: topService ? topService.name : 'N/A',
                insight: topService ? `${topService.count} ventas (${topService.percentage.toFixed(1)}%)` : 'Sin datos'
            });
        } catch (error) {
            logger.error('Error calculando métricas de servicios:', error);
        }
    };

    // Calcular métricas de clientes (recurrentes vs nuevos)
    const fetchCustomerMetrics = async () => {
        try {
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

            // Obtener todos los pacientes únicos que han hecho compras
            const { data: invoices, error } = await getTenantQuery('invoices', tenantId)
                .select('patient_id, created_at')
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Clientes que compraron este mes
            const thisMonthPatients = new Set(
                invoices
                    ?.filter(inv => new Date(inv.created_at) >= startOfMonth)
                    .map(inv => inv.patient_id)
                    .filter(Boolean) || []
            );

            // Clientes que compraron antes de este mes
            const previousPatients = new Set(
                invoices
                    ?.filter(inv => new Date(inv.created_at) < startOfMonth)
                    .map(inv => inv.patient_id)
                    .filter(Boolean) || []
            );

            const thisMonthTotal = thisMonthPatients.size;
            const recurrent = Array.from(thisMonthPatients).filter(id => previousPatients.has(id)).length;
            const newCustomers = thisMonthTotal - recurrent;

            const recurrentPercentage = thisMonthTotal > 0 ? (recurrent / thisMonthTotal) * 100 : 0;
            const newPercentage = thisMonthTotal > 0 ? (newCustomers / thisMonthTotal) * 100 : 0;

            setOperationalKpis(prev => prev.map(kpi => 
                kpi.label === 'Clientes Recurrentes' 
                    ? { 
                        ...kpi, 
                        value: `${recurrentPercentage.toFixed(0)}%`,
                        insight: `${recurrent} recurrentes / ${newCustomers} nuevos`
                    }
                    : kpi
            ));
        } catch (error) {
            logger.error('Error calculando métricas de clientes:', error);
        }
    };

    // Calcular métricas de mascotas
    const fetchPetMetrics = async () => {
        try {
            // Obtener todos los pacientes
            const { data: patients, error } = await getTenantQuery('patients', tenantId)
                .select('birth_date, breed, species');

            if (error) throw error;

            // Distribución por especie (Perros, Gatos, Otros)
            const speciesCounts = {
                dogs: 0,
                cats: 0,
                others: 0
            };

            patients?.forEach(patient => {
                if (!patient.species) return;
                
                const species = patient.species.toLowerCase().trim();
                if (species === 'perro' || species === 'dog' || species === 'canino' || species === 'canine') {
                    speciesCounts.dogs++;
                } else if (species === 'gato' || species === 'cat' || species === 'felino' || species === 'feline') {
                    speciesCounts.cats++;
                } else {
                    speciesCounts.others++;
                }
            });

            setSpeciesDistribution(speciesCounts);

            // Distribución por edad
            const now = new Date();
            const ageGroups = {
                cachorro: 0, // 0-1 año
                adulto: 0,   // 1-7 años
                senior: 0   // 7+ años
            };

            patients?.forEach(patient => {
                if (!patient.birth_date) return;
                
                const birthDate = new Date(patient.birth_date);
                const ageInYears = (now - birthDate) / (1000 * 60 * 60 * 24 * 365);
                
                if (ageInYears < 1) {
                    ageGroups.cachorro++;
                } else if (ageInYears < 7) {
                    ageGroups.adulto++;
                } else {
                    ageGroups.senior++;
                }
            });

            const totalWithAge = Object.values(ageGroups).reduce((sum, count) => sum + count, 0);
            setAgeDistribution([
                { label: 'Cachorros', count: ageGroups.cachorro, percentage: totalWithAge > 0 ? (ageGroups.cachorro / totalWithAge) * 100 : 0 },
                { label: 'Adultos', count: ageGroups.adulto, percentage: totalWithAge > 0 ? (ageGroups.adulto / totalWithAge) * 100 : 0 },
                { label: 'Seniors', count: ageGroups.senior, percentage: totalWithAge > 0 ? (ageGroups.senior / totalWithAge) * 100 : 0 }
            ]);

            // Top 5 razas
            const breedCounts = {};
            patients?.forEach(patient => {
                if (patient.breed) {
                    breedCounts[patient.breed] = (breedCounts[patient.breed] || 0) + 1;
                }
            });

            const topBreedsArray = Object.entries(breedCounts)
                .map(([breed, count]) => ({ breed, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            setTopBreeds(topBreedsArray);

            // Vacunas próximas a vencer (próximos 30 días)
            const thirtyDaysFromNow = new Date();
            thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

            const { data: vaccines, error: vaccinesError } = await getTenantQuery('vaccinations', tenantId)
                .select(`
                    id,
                    next_due_date,
                    vaccine_name,
                    patient_id,
                    patients!inner(
                        id,
                        name,
                        species,
                        breed,
                        owner_name,
                        owner_id,
                        owners:owner_id(
                            name,
                            email,
                            phone
                        )
                    )
                `)
                .not('next_due_date', 'is', null)
                .lte('next_due_date', thirtyDaysFromNow.toISOString().split('T')[0])
                .gte('next_due_date', now.toISOString().split('T')[0])
                .order('next_due_date', { ascending: true });

            if (!vaccinesError && vaccines) {
                setUpcomingVaccines(vaccines);
            } else {
                setUpcomingVaccines([]);
            }
        } catch (error) {
            logger.error('Error calculando métricas de mascotas:', error);
        }
    };

    // Memoizar transactions para evitar recálculos
    const transactions = useMemo(() => sales, [sales]);

    const exportToCSV = useCallback(() => {
        setExporting('Excel');
        setTimeout(() => {
            const headers = ['Fecha', 'Paciente', 'Factura', 'Concepto', 'Subtotal', 'Impuesto', 'Total', 'Método de Pago'];
            const rows = transactions.map(t => [
                t.fecha || '',
                t.paciente || 'N/A',
                t.invoice_number || '',
                (t.concepto || '').replace(/,/g, ''),
                `$${Number(t.subtotal || 0).toFixed(2)}`,
                `$${Number(t.tax || 0).toFixed(2)}`,
                t.monto || '$0.00',
                t.payment_method || 'N/A'
            ]);

            // Añadir BOM (\uFEFF) para que Excel reconozca UTF-8 (acentos y ñ)
            let csvContent = "\uFEFF"
                + "REPORTE DE FACTURACIÓN Y FINANZAS FOXY\n"
                + "Generado el: " + new Date().toLocaleString() + "\n\n"
                + headers.join(";") + "\n"
                + rows.map(e => e.join(";")).join("\n");

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", "Foxy_Reporte_Inteligencia_Negocio.csv");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setExporting(null);
        }, 1500);
    }, [transactions]);

    const exportToPDF = useCallback(() => {
        setExporting('PDF');
        setTimeout(() => {
            const doc = new jsPDF();

            // Título
            doc.setFontSize(22);
            doc.setTextColor(44, 110, 145); // Color primario Foxy
            doc.text("REPORTE FINANCIERO FOXY VMS", 20, 20);

            doc.setFontSize(12);
            doc.setTextColor(100);
            doc.text(`Generado el: ${new Date().toLocaleString()} `, 20, 30);

            // KPIs
            doc.setFontSize(16);
            doc.setTextColor(44, 110, 145);
            doc.text("Resumen de Indicadores", 20, 45);

            doc.setFontSize(12);
            doc.setTextColor(50);
            // Memoizar búsqueda de KPIs para evitar múltiples iteraciones
            const kpiMap = useMemo(() => {
                const map = {};
                kpis.forEach(k => map[k.label] = k.value);
                return map;
            }, [kpis]);
            const totalIngresos = kpiMap['Ingresos Totales'] || '$0.00';
            const totalVentas = kpiMap['Total Ventas'] || '0';
            const ticketPromedio = kpiMap['Ticket Promedio'] || '$0.00';
            doc.text(`- Ingresos Totales: ${totalIngresos}`, 25, 55);
            doc.text(`- Total Ventas: ${totalVentas}`, 25, 62);
            doc.text(`- Ticket Promedio: ${ticketPromedio}`, 25, 69);
            doc.text(`- Última actualización: ${new Date().toLocaleString()}`, 25, 76);

            // Tabla de Movimientos
            doc.setFontSize(16);
            doc.setTextColor(44, 110, 145);
            doc.text("Últimos Movimientos", 20, 95);

            doc.setFontSize(10);
            doc.setTextColor(150);
            doc.text("Fecha", 20, 105);
            doc.text("Paciente", 50, 105);
            doc.text("Concepto", 90, 105);
            doc.text("Monto", 160, 105);
            doc.line(20, 107, 190, 107);

            doc.setTextColor(50);
            let y = 115;
            const transactionsToShow = transactions.slice(0, 15); // Mostrar solo las primeras 15 para el PDF
            transactionsToShow.forEach(t => {
                if (y > 270) { // Nueva página si es necesario
                    doc.addPage();
                    y = 20;
                }
                doc.text(t.fecha || '', 20, y);
                doc.text((t.paciente || 'N/A').substring(0, 15), 50, y);
                doc.text((t.concepto || '').substring(0, 25), 90, y);
                doc.text(t.monto || '$0.00', 160, y);
                y += 10;
            });

            // Footer
            doc.setFontSize(10);
            doc.setTextColor(200);
            doc.text("Foxy - Gestión Veterinaria Integral", 105, 280, null, null, "center");

            doc.save("Foxy_Reporte_Inteligencia_Negocio_v2.pdf");
            setExporting(null);
        }, 2000);
    }, [kpis, transactions]);
    const [timeRange, setTimeRange] = useState('weekly'); // 'weekly', 'monthly', 'quarterly', 'semiannual', 'annual'
    const [comparisons, setComparisons] = useState([]); // Array of comparison series indices
    const [chartData, setChartData] = useState({ labels: [], main: [], c1: [], c2: [] });

    // Obtener datos reales de facturas para el gráfico de ingresos
    const fetchFinancialChartData = async () => {
        if (!tenantId) return;
        
        try {
            const now = new Date();
            let startDate, endDate, labels = [], mainData = [], comp1Data = [], comp2Data = [];

        switch (timeRange) {
                case 'weekly': {
                    // Últimos 7 días
                    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
                    for (let i = 6; i >= 0; i--) {
                        const date = new Date(now);
                        date.setDate(date.getDate() - i);
                        date.setHours(0, 0, 0, 0);
                        labels.push(days[date.getDay()]);
                        
                        const dayStart = new Date(date);
                        const dayEnd = new Date(date);
                        dayEnd.setHours(23, 59, 59, 999);
                        
                        const { data: dayInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', dayStart.toISOString())
                            .lte('created_at', dayEnd.toISOString());
                        
                        const dayTotal = dayInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        mainData.push(dayTotal);
                    }
                    
                    // Semana anterior para comparación
                    for (let i = 6; i >= 0; i--) {
                        const date = new Date(now);
                        date.setDate(date.getDate() - i - 7);
                        date.setHours(0, 0, 0, 0);
                        
                        const dayStart = new Date(date);
                        const dayEnd = new Date(date);
                        dayEnd.setHours(23, 59, 59, 999);
                        
                        const { data: dayInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', dayStart.toISOString())
                            .lte('created_at', dayEnd.toISOString());
                        
                        const dayTotal = dayInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        comp1Data.push(dayTotal);
                    }
                    break;
                }
                case 'monthly': {
                    // Últimas 4 semanas
                    startDate = new Date(now);
                    startDate.setDate(startDate.getDate() - 27);
                    
                    for (let i = 0; i < 4; i++) {
                        const weekStart = new Date(startDate);
                        weekStart.setDate(weekStart.getDate() + (i * 7));
                        const weekEnd = new Date(weekStart);
                        weekEnd.setDate(weekEnd.getDate() + 6);
                        
                        labels.push(`Sem ${i + 1}`);
                        
                        const { data: weekInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', weekStart.toISOString())
                            .lte('created_at', weekEnd.toISOString());
                        
                        const weekTotal = weekInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        mainData.push(weekTotal);
                    }
                    
                    // Mes anterior
                    const lastMonthStart = new Date(startDate);
                    lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);
                    for (let i = 0; i < 4; i++) {
                        const weekStart = new Date(lastMonthStart);
                        weekStart.setDate(weekStart.getDate() + (i * 7));
                        const weekEnd = new Date(weekStart);
                        weekEnd.setDate(weekEnd.getDate() + 6);
                        
                        const { data: weekInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', weekStart.toISOString())
                            .lte('created_at', weekEnd.toISOString());
                        
                        const weekTotal = weekInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        comp1Data.push(weekTotal);
                    }
                    break;
                }
                case 'quarterly': {
                    // Últimos 3 meses
                    for (let i = 2; i >= 0; i--) {
                        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
                        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
                        
                        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                        labels.push(monthNames[monthStart.getMonth()]);
                        
                        const { data: monthInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', monthStart.toISOString())
                            .lte('created_at', monthEnd.toISOString());
                        
                        const monthTotal = monthInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        mainData.push(monthTotal);
                    }
                    
                    // Trimestre anterior
                    for (let i = 5; i >= 3; i--) {
                        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
                        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
                        
                        const { data: monthInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', monthStart.toISOString())
                            .lte('created_at', monthEnd.toISOString());
                        
                        const monthTotal = monthInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        comp1Data.push(monthTotal);
                    }
                    break;
                }
                case 'semiannual': {
                    // Últimos 6 meses
                    for (let i = 5; i >= 0; i--) {
                        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
                        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
                        
                        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                        labels.push(monthNames[monthStart.getMonth()]);
                        
                        const { data: monthInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', monthStart.toISOString())
                            .lte('created_at', monthEnd.toISOString());
                        
                        const monthTotal = monthInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        mainData.push(monthTotal);
                    }
                    break;
                }
                case 'annual': {
                    // Últimos 12 meses
                    for (let i = 11; i >= 0; i--) {
                        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
                        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
                        
                        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                        labels.push(monthNames[monthStart.getMonth()]);
                        
                        const { data: monthInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', monthStart.toISOString())
                            .lte('created_at', monthEnd.toISOString());
                        
                        const monthTotal = monthInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        mainData.push(monthTotal);
                    }
                    
                    // Año anterior
                    for (let i = 23; i >= 12; i--) {
                        const monthStart = new Date(now.getFullYear() - 1, now.getMonth() - (i - 12), 1);
                        const monthEnd = new Date(now.getFullYear() - 1, now.getMonth() - (i - 12) + 1, 0);
                        
                        const { data: monthInvoices } = await getTenantQuery('invoices', tenantId)
                            .select('total')
                            .gte('created_at', monthStart.toISOString())
                            .lte('created_at', monthEnd.toISOString());
                        
                        const monthTotal = monthInvoices?.reduce((sum, inv) => sum + Number(inv.total || 0), 0) || 0;
                        comp1Data.push(monthTotal);
                    }
                    break;
                }
            }

            setChartData({ labels, main: mainData, c1: comp1Data, c2: comp2Data });
        } catch (error) {
            logger.error('Error cargando datos del gráfico:', error);
        }
    };

    // Actualizar gráfico cuando cambia el rango de tiempo
    useEffect(() => {
        if (tenantId) {
            fetchFinancialChartData();
        }
    }, [timeRange, tenantId]);

    const { labels, main, c1, c2 } = chartData;

    // Prepare Series
    const series = [
        { label: 'Ingresos Actuales', data: main, color: '#2C6E91' } // Foxy Primary
    ];

    if (comparisons.includes(0)) {
        series.push({ label: 'Periodo Anterior', data: c1, color: '#FF6F00' }); // Foxy Secondary
    }
    if (comparisons.includes(1)) {
        series.push({ label: 'Año Pasado', data: c2, color: '#00897B' }); // Teal
    }

    const toggleComparison = () => {
        if (comparisons.length === 0) setComparisons([0]);
        else if (comparisons.length === 1) setComparisons([0, 1]);
        else setComparisons([]);
    };

    return (
        <div className="reports-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Inteligencia de Negocio</h1>
                    <p>Análisis de datos, métricas de rendimiento e insights para la toma de decisiones estratégicas.</p>
                </div>
                <div className="header-actions">
                    <button
                        className="btn-secondary export-btn"
                        onClick={exportToPDF}
                        disabled={exporting}
                        title={exporting === 'PDF' ? 'Generando PDF...' : 'Exportar PDF'}
                    >
                        {exporting === 'PDF' ? (
                            <i className="fi fi-ts-spinner"></i>
                        ) : (
                            <i className="fi fi-ts-file-pdf"></i>
                        )}
                    </button>
                    <button
                        className="btn-primary export-btn"
                        onClick={exportToCSV}
                        disabled={exporting}
                        title={exporting === 'Excel' ? 'Preparando Excel...' : 'Exportar Excel'}
                    >
                        {exporting === 'Excel' ? (
                            <i className="fi fi-ts-spinner"></i>
                        ) : (
                            <i className="fi fi-ts-file-spreadsheet"></i>
                        )}
                    </button>
                </div>
            </header>

            <section className="kpi-grid">
                {kpis.map((kpi, index) => (
                    <div key={index} className="kpi-card foxy-glass">
                        <div className="kpi-icon-wrapper" style={{ color: kpi.color }}>
                            <i className={`fi ${kpi.icon} `}></i>
                        </div><div className="kpi-info"><span className="kpi-label">{kpi.label}</span>
                            <span className="kpi-value" style={{ color: kpi.color }}>{kpi.value}</span>
                            <span className={`kpi-trend ${kpi.trend.startsWith('+') ? 'positive' : 'negative'} `}>
                                {kpi.trend} vs mes anterior
                            </span>
                        </div></div>
                ))}
            </section>

            {/* Nuevos KPIs Operativos */}
            <section className="kpi-grid operational-kpis">
                {operationalKpis.map((kpi, index) => {
                    const isPercentageCard = kpi.label === 'Tasa de Asistencia' || kpi.label === 'Clientes Recurrentes';
                    
                    // Renderizar iconos específicos con SVG si es necesario
                    const renderIcon = () => {
                        if (kpi.label === 'Tasa de Asistencia') {
                            // SVG de calendario con check
                            return (
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '1.4rem', height: '1.4rem' }}>
                                    <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" fill="none"/>
                                    <line x1="8" y1="2" x2="8" y2="6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                                    <line x1="16" y1="2" x2="16" y2="6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                                    <line x1="3" y1="10" x2="21" y2="10" stroke="currentColor" strokeWidth="2"/>
                                    <path d="M9 16L11 18L15 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                            );
                        } else if (kpi.label === 'Clientes Recurrentes') {
                            // SVG de usuarios
                            return (
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '1.4rem', height: '1.4rem' }}>
                                    <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2" fill="none"/>
                                    <path d="M3 21V19C3 15.6863 5.68629 13 9 13C12.3137 13 15 15.6863 15 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                                    <circle cx="16" cy="11" r="3" stroke="currentColor" strokeWidth="2" fill="none"/>
                                    <path d="M21 20V18C21 16.3431 19.6569 15 18 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                                </svg>
                            );
                        }
                        // Fallback a icono de fuente
                        return <i className={`fi ${kpi.icon}`} style={{ color: kpi.color, fontSize: '1.4rem' }}></i>;
                    };
                    
                    return (
                        <div key={index} className={`kpi-card foxy-glass operational-kpi-card ${isPercentageCard ? 'percentage-card' : ''}`}>
                            <div className="kpi-icon-wrapper" style={{ color: kpi.color }}>
                                {renderIcon()}
                            </div>
                            <div className="kpi-info">
                                <span className="kpi-label">{kpi.label}</span>
                                {!isPercentageCard && (
                                    <span className="kpi-value" style={{ color: kpi.color }}>{kpi.value}</span>
                                )}
                                {kpi.insight && !isPercentageCard && (
                                    <span className="kpi-insight" style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                        {kpi.insight}
                                    </span>
                                )}
                            </div>
                            {isPercentageCard && (
                                <div className="kpi-percentage-right">
                                    <span className="kpi-value" style={{ color: kpi.color }}>{kpi.value}</span>
                                    {kpi.insight && (
                                        <span className="kpi-insight" style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                            {kpi.insight}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </section>

            <div className="reports-charts-grid">
                <div className="chart-placeholder foxy-glass">
                    <div className="chart-header-controls">
                        <h3><i className="fi fi-ts-chart-histogram"></i> Análisis de Ingresos</h3>
                        <div className="chart-controls">
                            <div className="time-toggles">
                                {['weekly', 'monthly', 'quarterly', 'semiannual', 'annual'].map(range => (
                                    <button
                                        key={range}
                                        className={`time-btn ${timeRange === range ? 'active' : ''}`}
                                        onClick={() => setTimeRange(range)}
                                    >
                                        {range === 'weekly' && 'Sem'}
                                        {range === 'monthly' && 'Mes'}
                                        {range === 'quarterly' && 'Tri'}
                                        {range === 'semiannual' && 'Semes'}
                                        {range === 'annual' && 'Año'}
                                    </button>
                                ))}
                            </div>
                            <button className={`compare-btn ${comparisons.length > 0 ? 'active' : ''}`} onClick={toggleComparison}>
                                <i className="fi fi-ts-shuffle"></i>
                                {comparisons.length === 0 ? 'Comparar' : comparisons.length === 1 ? '+1 Comparativa' : 'Limpiar'}
                            </button>
                        </div>
                    </div>

                    <div style={{ height: '260px', width: '100%', marginTop: '1rem' }}>
                        <FinancialChart labels={labels} series={series} />
                    </div>
                </div>

                <div className="chart-placeholder foxy-glass">
                    <h3><i className="fi fi-ts-chart-pie-alt"></i> Distribución por Especie</h3>
                    <div style={{ height: '280px', width: '100%', position: 'relative', padding: '1rem 0' }}>
                        <SpeciesChart speciesData={speciesDistribution} />
                    </div>
                </div>
            </div>

            {/* Nuevo gráfico de servicios más utilizados */}
            <div className="reports-charts-grid">
                <div className="chart-placeholder foxy-glass">
                    <h3><i className="fi fi-ts-chart-bar"></i> Servicios Más Utilizados</h3>
                    <div style={{ marginTop: '1rem' }}>
                        <ServicesChart 
                            data={topServices.map((service, index) => ({
                                name: service.name,
                                count: service.count,
                                percentage: service.percentage,
                                color: index === 0 ? 'var(--primary-color)' : 
                                       index === 1 ? 'var(--secondary-color)' : 
                                       '#9C27B0'
                            }))} 
                        />
                    </div>
                    {/* Card de Servicio Más Vendido centrado debajo del gráfico */}
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1.5rem' }}>
                        <div className="kpi-card foxy-glass operational-kpi-card" style={{ maxWidth: '450px', width: '100%', padding: '1.5rem' }}>
                            <div className="kpi-icon-wrapper" style={{ color: '#2196F3' }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '1.4rem', height: '1.4rem' }}>
                                    <path d="M3 3V21H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M7 16L12 11L16 15L21 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M21 10V3H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                            </div>
                            <div className="kpi-info">
                                <span className="kpi-label">Servicios Más Vendidos</span>
                                <span className="kpi-value" style={{ color: '#2196F3' }}>{topServiceKpi.value}</span>
                                {topServiceKpi.insight && (
                                    <span className="kpi-insight" style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                        {topServiceKpi.insight}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Métricas de Mascotas */}
                <div className="chart-placeholder foxy-glass">
                    <h3><i className="fi fi-ts-paw"></i> Métricas de Mascotas</h3>
                    <div className="pet-metrics-content">
                        {/* Distribución por edad */}
                        <div className="pet-metrics-section">
                            <h4 className="pet-metrics-title">Distribución por Edad</h4>
                            {ageDistribution.length > 0 ? (
                                <div className="age-distribution-list">
                                    {ageDistribution.map((group, index) => {
                                        // Colores con degradados fluidos
                                        const gradientColors = [
                                            { start: '#2C6E91', end: '#1A4D6B' }, // Azul primario
                                            { start: '#FF6F00', end: '#CC5900' }, // Naranja secundario
                                            { start: '#9C27B0', end: '#7B1FA2' }   // Morado
                                        ];
                                        const colors = gradientColors[index] || gradientColors[0];
                                        
                                        return (
                                            <div key={index} className="age-distribution-item">
                                                <span className="age-label">{group.label}:</span>
                                                <div className="age-bar-container">
                                                    <div 
                                                        className="age-bar"
                                                        style={{ 
                                                            width: `${group.percentage}%`,
                                                            background: `linear-gradient(90deg, ${colors.start} 0%, ${colors.end} 100%)`
                                                        }}
                                                    />
                                                </div>
                                                <span className="age-value">
                                                    {group.count} ({group.percentage.toFixed(1)}%)
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="no-data-message">Sin datos de edad disponibles</p>
                            )}
                        </div>

                        {/* Vacunas próximas a vencer */}
                        <div 
                            className="vaccines-card" 
                            onClick={() => upcomingVaccines.length > 0 && setIsVaccinesModalOpen(true)}
                            style={{ 
                                cursor: upcomingVaccines.length > 0 ? 'pointer' : 'default',
                                transition: 'all 0.3s ease'
                            }}
                            onMouseEnter={(e) => {
                                if (upcomingVaccines.length > 0) {
                                    e.currentTarget.style.transform = 'scale(1.02)';
                                    e.currentTarget.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.15)';
                                }
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'scale(1)';
                                e.currentTarget.style.boxShadow = '';
                            }}
                        >
                            <div style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'flex-start',
                                marginBottom: '0.75rem'
                            }}>
                                <h4 className="pet-metrics-title" style={{ margin: 0 }}>
                                    <i className="fi fi-ts-syringe"></i> Vacunas Próximas a Vencer
                                </h4>
                                <div style={{ 
                                    display: 'flex', 
                                    flexDirection: 'column', 
                                    alignItems: 'flex-end',
                                    gap: '0.25rem'
                                }}>
                                    <div className="vaccines-count" style={{ margin: 0, fontSize: '1.8rem' }}>
                                        {upcomingVaccines.length}
                                    </div>
                                    <p className="vaccines-subtitle" style={{ margin: 0 }}>
                                        Próximos 30 días
                                    </p>
                                </div>
                            </div>
                            {upcomingVaccines.length > 0 ? (
                                <>
                                    <div className="vaccines-list" style={{ marginTop: '0.75rem', maxHeight: '150px', overflowY: 'auto' }}>
                                        {upcomingVaccines.slice(0, 3).map((vaccine, index) => (
                                            <div key={vaccine.id || index} className="vaccine-item" style={{ 
                                                padding: '0.5rem', 
                                                marginBottom: '0.5rem', 
                                                background: 'rgba(255, 255, 255, 0.05)', 
                                                borderRadius: '6px',
                                                fontSize: '0.85rem'
                                            }}>
                                                <div style={{ fontWeight: 600, color: 'var(--text-color)' }}>
                                                    {vaccine.patients?.name || 'Mascota'}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: '0.25rem' }}>
                                                    {vaccine.vaccine_name || 'Vacuna'}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                                    Vence: {vaccine.next_due_date ? formatDateDDMMYYYY(vaccine.next_due_date) : 'N/A'}
                                                </div>
                                            </div>
                                        ))}
                                        {upcomingVaccines.length > 3 && (
                                            <div style={{ fontSize: '0.75rem', opacity: 0.6, textAlign: 'center', marginTop: '0.5rem' }}>
                                                +{upcomingVaccines.length - 3} más
                                            </div>
                                        )}
                                    </div>
                                    <p style={{ fontSize: '0.7rem', opacity: 0.7, marginTop: '0.5rem', textAlign: 'center', fontStyle: 'italic' }}>
                                        Haz clic para ver detalles y contactar dueños
                                    </p>
                                </>
                            ) : (
                                <p style={{ fontSize: '0.75rem', opacity: 0.6, marginTop: '0.5rem', textAlign: 'center' }}>
                                    No hay vacunas próximas a vencer
                                </p>
                            )}
                        </div>

                        {/* Top 5 razas */}
                        <div className="pet-metrics-section">
                            <h4 className="pet-metrics-title">Top 5 Razas Más Frecuentes</h4>
                            {topBreeds.length > 0 ? (
                                <div className="breeds-list">
                                    {topBreeds.map((breed, index) => (
                                        <div key={index} className="breed-item">
                                            <span className="breed-rank">{index + 1}.</span>
                                            <span className="breed-name">{breed.breed}</span>
                                            <span className="breed-count">
                                                {breed.count} {breed.count === 1 ? 'mascota' : 'mascotas'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="no-data-message">Sin datos de razas disponibles</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="recent-transactions foxy-glass">
                <h3><i className="fi fi-ts-receipt"></i> Últimos Ingresos</h3>
                {loading ? (
                    <div style={{ padding: '2rem', textAlign: 'center', opacity: 0.7 }}>
                        <i className="fi fi-ts-spinner" style={{ animation: 'spin 1s linear infinite' }}></i>
                        <p>Cargando ventas...</p>
                    </div>
                ) : transactions.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', opacity: 0.7 }}>
                        <i className="fi fi-ts-receipt" style={{ fontSize: '2rem', marginBottom: '1rem' }}></i>
                        <p>No hay ventas registradas aún.</p>
                        <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>Las ventas aparecerán aquí cuando se generen facturas.</p>
                    </div>
                ) : (
                    <>
                        {/* Vista de tabla para desktop */}
                        <table className="mini-table desktop-table">
                        <thead>
                            <tr>
                                <th><i className="fi fi-ts-calendar"></i> Fecha</th>
                                <th><i className="fi fi-ts-circle-user"></i> Paciente</th>
                                    <th><i className="fi fi-ts-file-invoice"></i> Factura</th>
                                <th><i className="fi fi-ts-memo-circle-check"></i> Concepto</th>
                                <th><i className="fi fi-ts-usd-square"></i> Monto</th>
                            </tr>
                        </thead>
                        <tbody>
                            {transactions.map((t, i) => (
                                <tr key={i}>
                                    <td>{t.fecha}</td>
                                    <td>{t.paciente}</td>
                                        <td>{t.invoice_number || 'N/A'}</td>
                                    <td>{t.concepto}</td>
                                    <td>{t.monto}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                        {/* Vista de cards para móvil */}
                        <div className="transactions-cards mobile-cards">
                            {transactions.map((t, i) => (
                                <div key={i} className="transaction-card foxy-glass">
                                    <div className="transaction-card-header">
                                        <div className="transaction-card-title">
                                            <h4>{t.paciente}</h4>
                                            <span className="transaction-date">{t.fecha}</span>
                                        </div>
                                        <span className="transaction-amount">{t.monto}</span>
                                    </div>
                                    <div className="transaction-card-body">
                                        <div className="transaction-info-row">
                                            <span className="info-label">Factura:</span>
                                            <span className="info-value">{t.invoice_number || 'N/A'}</span>
                                        </div>
                                        <div className="transaction-info-row">
                                            <span className="info-label">Concepto:</span>
                                            <span className="info-value">{t.concepto}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <CreateInvoiceModal
                isOpen={isInvoiceModalOpen}
                onClose={() => setIsInvoiceModalOpen(false)}
                onSuccess={() => {
                    // Refrescar datos si fuera necesario
                }}
            />

            {/* Modal de Vacunas Próximas a Vencer */}
            {isVaccinesModalOpen && (
                <div 
                    className="modal-overlay" 
                    onClick={() => setIsVaccinesModalOpen(false)}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0, 0, 0, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 10000,
                        padding: '1rem'
                    }}
                >
                    <div 
                        className="vaccines-modal foxy-glass"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: 'rgba(255, 255, 255, 0.95)',
                            backdropFilter: 'blur(10px)',
                            borderRadius: '15px',
                            padding: '2rem',
                            maxWidth: '800px',
                            width: '100%',
                            maxHeight: '90vh',
                            overflowY: 'auto',
                            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ margin: 0, color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <i className="fi fi-ts-syringe"></i>
                                Vacunas Próximas a Vencer
                            </h2>
                            <button
                                onClick={() => setIsVaccinesModalOpen(false)}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    fontSize: '1.5rem',
                                    cursor: 'pointer',
                                    color: 'var(--text-color)',
                                    padding: '0.5rem',
                                    lineHeight: 1
                                }}
                            >
                                &times;
                            </button>
                        </div>

                        <p style={{ marginBottom: '1.5rem', opacity: 0.8, fontSize: '0.9rem' }}>
                            {upcomingVaccines.length} {upcomingVaccines.length === 1 ? 'vacuna próxima a vencer' : 'vacunas próximas a vencer'} en los próximos 30 días
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {upcomingVaccines.map((vaccine) => {
                                const patient = vaccine.patients;
                                const owner = patient?.owners || null;
                                const ownerName = owner?.name || patient?.owner_name || 'Sin dueño';
                                const ownerEmail = owner?.email || null;
                                const ownerPhone = owner?.phone || null;
                                
                                return (
                                    <div 
                                        key={vaccine.id}
                                        className="vaccine-detail-card"
                                        style={{
                                            background: 'rgba(255, 255, 255, 0.6)',
                                            border: '1px solid rgba(44, 110, 145, 0.2)',
                                            borderRadius: '10px',
                                            padding: '1.5rem',
                                            transition: 'all 0.3s ease',
                                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)'
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                                            <div style={{ flex: 1 }}>
                                                <h3 style={{ margin: 0, marginBottom: '0.5rem', color: 'var(--primary-color)', fontSize: '1.1rem' }}>
                                                    {patient?.name || 'Mascota sin nombre'}
                                                </h3>
                                                <div style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '0.25rem' }}>
                                                    <strong>Especie:</strong> {patient?.species || 'N/A'} {patient?.breed ? `- ${patient.breed}` : ''}
                                                </div>
                                                <div style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '0.5rem' }}>
                                                    <strong>Vacuna:</strong> {vaccine.vaccine_name || 'N/A'}
                                                </div>
                                                <div style={{ 
                                                    fontSize: '0.85rem', 
                                                    padding: '0.5rem', 
                                                    background: 'rgba(255, 152, 0, 0.1)', 
                                                    borderRadius: '6px',
                                                    display: 'inline-block',
                                                    marginTop: '0.5rem'
                                                }}>
                                                    <strong>Vence:</strong> {vaccine.next_due_date ? formatDateDDMMYYYY(vaccine.next_due_date) : 'N/A'}
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ 
                                            borderTop: '1px solid rgba(44, 110, 145, 0.2)', 
                                            paddingTop: '1rem', 
                                            marginTop: '1rem' 
                                        }}>
                                            <h4 style={{ margin: 0, marginBottom: '0.75rem', fontSize: '0.95rem', color: 'var(--text-color)' }}>
                                                <i className="fi fi-ts-user" style={{ marginRight: '0.5rem' }}></i>
                                                Información del Dueño
                                            </h4>
                                            <div style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                                                <strong>Nombre:</strong> {ownerName}
                                            </div>
                                            {ownerEmail && (
                                                <div style={{ 
                                                    fontSize: '0.9rem', 
                                                    marginBottom: '0.5rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.5rem'
                                                }}>
                                                    <i className="fi fi-ts-envelope"></i>
                                                    <strong>Email:</strong>{' '}
                                                    <a 
                                                        href={`mailto:${ownerEmail}`}
                                                        style={{ color: 'var(--primary-color)', textDecoration: 'none' }}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        {ownerEmail}
                                                    </a>
                                                </div>
                                            )}
                                            {ownerPhone && (
                                                <div style={{ 
                                                    fontSize: '0.9rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.5rem'
                                                }}>
                                                    <i className="fi fi-ts-phone"></i>
                                                    <strong>Teléfono:</strong>{' '}
                                                    <a 
                                                        href={`tel:${ownerPhone}`}
                                                        style={{ color: 'var(--primary-color)', textDecoration: 'none' }}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        {ownerPhone}
                                                    </a>
                                                </div>
                                            )}
                                            {!ownerEmail && !ownerPhone && (
                                                <div style={{ fontSize: '0.85rem', opacity: 0.6, fontStyle: 'italic' }}>
                                                    No hay información de contacto disponible
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {upcomingVaccines.length === 0 && (
                            <div style={{ textAlign: 'center', padding: '2rem', opacity: 0.6 }}>
                                <i className="fi fi-ts-syringe" style={{ fontSize: '3rem', marginBottom: '1rem', display: 'block' }}></i>
                                <p>No hay vacunas próximas a vencer</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Reports;
