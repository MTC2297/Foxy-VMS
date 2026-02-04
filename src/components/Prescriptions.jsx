import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { jsPDF } from 'jspdf';
import { useTenant } from '../contexts/TenantContext';
import { supabase, getTenantQuery, deleteWithTenant, insertWithTenant } from '../lib/supabaseClient';
import { isTableOrRelationNotFound } from '../lib/errorHandler';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '../lib/dateUtils';
import { sendEmail } from '../lib/emailService';
import { useDebounce } from '../hooks/useDebounce';
import FoxySelect from './ui/FoxySelect';
import FoxyCombobox from './ui/FoxyCombobox';
import CreateInvoiceModal from './CreateInvoiceModal';
import { useToast } from '../contexts/ToastContext';
import { logger } from '../lib/logger';
import './Prescriptions.css';

const PDF_LINE_HEIGHT = 6
const PDF_PAGE_TOP = 20
const PDF_PAGE_BOTTOM = 275
const PDF_WATERMARK_OPACITY = 0.22 // Logo central de la veterinaria: visible pero semi-transparente para no obstruir lectura
const PDF_LOGO_MAX_WIDTH = 400 // Reducir logo para que el PDF no supere límites de request (request entity too large)
const PDF_LOGO_JPEG_QUALITY = 0.85

/** Redimensiona y comprime una imagen data URL para reducir el tamaño del PDF y del request al enviar por correo. */
function compressImageDataUrlForPDF(dataUrl, maxWidth = PDF_LOGO_MAX_WIDTH, jpegQuality = PDF_LOGO_JPEG_QUALITY) {
    return new Promise((resolve, reject) => {
        if (!dataUrl || typeof dataUrl !== 'string') {
            resolve(null)
            return
        }
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
            try {
                let w = img.width
                let h = img.height
                if (w > maxWidth) {
                    h = (h * maxWidth) / w
                    w = maxWidth
                }
                const canvas = document.createElement('canvas')
                canvas.width = w
                canvas.height = h
                const ctx = canvas.getContext('2d')
                ctx.drawImage(img, 0, 0, w, h)
                resolve(canvas.toDataURL('image/jpeg', jpegQuality))
            } catch (e) {
                reject(e)
            }
        }
        img.onerror = () => resolve(null)
        img.src = dataUrl
    })
}

/** Devuelve una data URL de la imagen con opacidad aplicada (para watermark). */
function imageDataUrlWithOpacity(dataUrl, opacity) {
    return new Promise((resolve, reject) => {
        if (!dataUrl || typeof dataUrl !== 'string') {
            resolve(null)
            return
        }
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas')
                canvas.width = img.width
                canvas.height = img.height
                const ctx = canvas.getContext('2d')
                ctx.globalAlpha = Math.min(1, Math.max(0, opacity))
                ctx.drawImage(img, 0, 0)
                resolve(canvas.toDataURL('image/png'))
            } catch (e) {
                reject(e)
            }
        }
        img.onerror = () => resolve(null)
        img.src = dataUrl
    })
}

/** Dibuja el logo central de la veterinaria en la página actual (centrado, semi-transparente, bien visible). */
function pdfAddWatermark(doc, watermarkDataUrl) {
    if (!watermarkDataUrl) return
    try {
        const pageW = 210
        const pageH = 297
        const w = 120
        const h = 75
        doc.addImage(watermarkDataUrl, 'PNG', (pageW - w) / 2, (pageH - h) / 2 - 15, w, h)
    } catch (e) {
        logger.warn('No se pudo añadir logo central al PDF:', e)
    }
}

function pdfCheckPage(doc, yPos, watermarkDataUrl) {
    if (yPos > PDF_PAGE_BOTTOM) {
        doc.addPage()
        pdfAddWatermark(doc, watermarkDataUrl)
        return PDF_PAGE_TOP
    }
    return yPos
}

/** Genera un PDF según plantilla: encabezado (Foxy + nombre veterinaria), datos paciente/propietario, cuerpo con logo veterinaria como watermark, receta/factura, pie con firma y doctor responsable. */
async function generateRecetaFacturaPDFAsBase64({
    clinicName = '',
    clinicLogoUrl = '',
    patientDisplay,
    ownerDisplay,
    ownerEmail = '',
    dateStr,
    prescriptionMeds = [],
    invoiceMedications = [],
    invoiceServices = [],
    invoiceLabTests = [],
    invoiceSurgeries = [],
    notes = '',
    careInstructions = '',
    subtotal = 0,
    tax = 0,
    total = 0,
    vetData = {},
    foxyLogoDataUrl = null,
}) {
    let watermarkDataUrl = null
    if (clinicLogoUrl) {
        try {
            const compressedLogo = await compressImageDataUrlForPDF(clinicLogoUrl)
            if (compressedLogo) {
                watermarkDataUrl = await imageDataUrlWithOpacity(compressedLogo, PDF_WATERMARK_OPACITY)
            }
        } catch (e) {
            logger.warn('Logo veterinaria no pudo aplicarse como watermark:', e)
        }
    }

    const doc = new jsPDF()
    // ——— Encabezado (fondo azul-verde, estilo Canva): logo Foxy esquina superior izquierda, nombre veterinaria grande a la derecha ———
    const headerH = 48
    doc.setFillColor(44, 110, 145)
    doc.rect(0, 0, 210, headerH, 'F')
    doc.setTextColor(255, 255, 255)
    if (foxyLogoDataUrl) {
        try {
            doc.addImage(foxyLogoDataUrl, 'PNG', 12, 8, 40, 32)
        } catch (e) {
            doc.setFontSize(20)
            doc.text('Foxy VMS', 20, 30)
        }
    } else {
        doc.setFontSize(20)
        doc.text('Foxy VMS', 20, 30)
    }
    doc.setFontSize(24)
    doc.setFont(undefined, 'bold')
    const clinicNameStr = String(clinicName || 'Nombre Veterinaria').substring(0, 45)
    doc.text(clinicNameStr, 198, 32, { align: 'right' })
    doc.setFont(undefined, 'normal')
    doc.setTextColor(0, 0, 0)

    // ——— Datos paciente y propietario ———
    const bodyTop = headerH + 14
    doc.setFontSize(11)
    doc.text(`Fecha: ${dateStr}`, 20, bodyTop)
    doc.text(`Paciente: ${(patientDisplay || '').substring(0, 40)}`, 20, bodyTop + 10)
    doc.text(`Propietario: ${(ownerDisplay || '').substring(0, 35)}`, 120, bodyTop)
    if (ownerEmail) doc.text(`Correo: ${String(ownerEmail).substring(0, 40)}`, 120, bodyTop + 10)
    doc.setLineWidth(0.5)
    doc.line(20, bodyTop + 16, 190, bodyTop + 16)

    // ——— Logo central de la veterinaria (semi-transparente, centrado en el cuerpo, bien visible) ———
    pdfAddWatermark(doc, watermarkDataUrl)

    let yPos = bodyTop + 24
    const hasInvoice = invoiceMedications.length > 0 || invoiceServices.length > 0 || invoiceLabTests.length > 0 || invoiceSurgeries.length > 0

    // ——— RECETA (medicamentos sin vendido en clínica) ———
    if (prescriptionMeds.length > 0) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.setTextColor(44, 110, 145)
        doc.text('Receta', 20, yPos)
        doc.setTextColor(0, 0, 0)
        doc.setFont(undefined, 'normal')
        doc.setFontSize(11)
        yPos += PDF_LINE_HEIGHT + 2
        prescriptionMeds.forEach((med, idx) => {
            yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
            doc.setFont(undefined, 'bold')
            doc.text(`${idx + 1}. ${(med.name || '').substring(0, 50)}`, 20, yPos)
            yPos += PDF_LINE_HEIGHT
            doc.setFont(undefined, 'normal')
            if (med.dosage) { doc.text(`   Dosis: ${String(med.dosage).substring(0, 60)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
            if (med.frequency) { doc.text(`   Frecuencia: ${String(med.frequency).substring(0, 60)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
            if (med.duration) { doc.text(`   Duración: ${String(med.duration).substring(0, 60)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
            yPos += 4
        })
        yPos += 6
    }

    // ——— FACTURA ———
    if (hasInvoice) {
        yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.setTextColor(44, 110, 145)
        doc.text('Factura', 20, yPos)
        doc.setTextColor(0, 0, 0)
        doc.setFont(undefined, 'normal')
        doc.setFontSize(11)
        yPos += PDF_LINE_HEIGHT + 4

        // Factura - Medicamentos (vendidos en clínica): descripción con dosis/frecuencia/duración + cant, p.unit, total
        if (invoiceMedications.length > 0) {
            doc.setFont(undefined, 'bold')
            doc.text('Medicamentos', 20, yPos)
            yPos += PDF_LINE_HEIGHT + 2
            doc.setFont(undefined, 'normal')
            invoiceMedications.forEach((item) => {
                yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
                doc.text(`Descripción: ${(item.name || '').substring(0, 35)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT
                if (item.dosage) { doc.text(`  Dosis: ${String(item.dosage).substring(0, 55)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
                if (item.frequency) { doc.text(`  Frecuencia: ${String(item.frequency).substring(0, 55)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
                if (item.duration) { doc.text(`  Duración: ${String(item.duration).substring(0, 55)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
                doc.text(`  Cant: ${item.qty ?? 1}  |  P.Unit: $${parseFloat(item.unitPrice ?? 0).toFixed(2)}  |  Total: $${parseFloat(item.total ?? 0).toFixed(2)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT + 2
            })
            yPos += 2
        }

        // Factura - Servicios: descripción (nombre), notas, cuidados
        if (invoiceServices.length > 0) {
            yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
            doc.setFont(undefined, 'bold')
            doc.text('Servicios', 20, yPos)
            yPos += PDF_LINE_HEIGHT + 2
            doc.setFont(undefined, 'normal')
            invoiceServices.forEach((item) => {
                yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
                doc.text(`Descripción: ${(item.name || '').substring(0, 50)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT
                if (item.description) {
                    const lines = doc.splitTextToSize(String(item.description).substring(0, 200), 170)
                    lines.forEach((line) => { doc.text(`  ${line}`, 20, yPos); yPos += PDF_LINE_HEIGHT })
                }
                doc.text(`  Cant: ${item.qty ?? 1}  |  Total: $${parseFloat(item.total ?? 0).toFixed(2)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT + 2
            })
            if (notes) { doc.text(`Notas: ${String(notes).substring(0, 120)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
            yPos += 2
        }

        // Factura - Exámenes complementarios: descripción (nombre), explicación (item_description)
        if (invoiceLabTests.length > 0) {
            yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
            doc.setFont(undefined, 'bold')
            doc.text('Exámenes complementarios', 20, yPos)
            yPos += PDF_LINE_HEIGHT + 2
            doc.setFont(undefined, 'normal')
            invoiceLabTests.forEach((item) => {
                yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
                doc.text(`Descripción: ${(item.name || '').substring(0, 50)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT
                if (item.item_description) {
                    const lines = doc.splitTextToSize(String(item.item_description).substring(0, 250), 170)
                    lines.forEach((line) => { doc.text(`  ${line}`, 20, yPos); yPos += PDF_LINE_HEIGHT })
                }
                doc.text(`  Cant: ${item.qty ?? 1}  |  Total: $${parseFloat(item.total ?? 0).toFixed(2)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT + 2
            })
            yPos += 2
        }

        // Factura - Procedimientos quirúrgicos: descripción (nombre), explicación (item_description)
        if (invoiceSurgeries.length > 0) {
            yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
            doc.setFont(undefined, 'bold')
            doc.text('Procedimientos quirúrgicos', 20, yPos)
            yPos += PDF_LINE_HEIGHT + 2
            doc.setFont(undefined, 'normal')
            invoiceSurgeries.forEach((item) => {
                yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
                doc.text(`Descripción: ${(item.name || '').substring(0, 50)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT
                if (item.item_description) {
                    const lines = doc.splitTextToSize(String(item.item_description).substring(0, 250), 170)
                    lines.forEach((line) => { doc.text(`  ${line}`, 20, yPos); yPos += PDF_LINE_HEIGHT })
                }
                doc.text(`  Cant: ${item.qty ?? 1}  |  Total: $${parseFloat(item.total ?? 0).toFixed(2)}`, 20, yPos)
                yPos += PDF_LINE_HEIGHT + 2
            })
            yPos += 2
        }

        // Cuidados (una sola vez al final de Factura si hay servicios, exámenes o procedimientos)
        const hasServicesLabOrSurgical = invoiceServices.length > 0 || invoiceLabTests.length > 0 || invoiceSurgeries.length > 0
        if (hasServicesLabOrSurgical && careInstructions) {
            yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
            doc.setFont(undefined, 'bold')
            doc.text('Cuidados:', 20, yPos)
            yPos += PDF_LINE_HEIGHT
            doc.setFont(undefined, 'normal')
            const lines = doc.splitTextToSize(String(careInstructions).substring(0, 400), 170)
            lines.forEach((line) => { doc.text(line, 20, yPos); yPos += PDF_LINE_HEIGHT })
            yPos += 4
        }

        // Totales
        yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
        yPos += 4
        doc.setFontSize(12)
        doc.text(`Subtotal: $${parseFloat(subtotal || 0).toFixed(2)}`, 150, yPos)
        yPos += 8
        doc.text(`IVA (15%): $${parseFloat(tax || 0).toFixed(2)}`, 150, yPos)
        yPos += 8
        doc.setFont(undefined, 'bold')
        doc.text(`TOTAL: $${parseFloat(total || 0).toFixed(2)}`, 150, yPos)
        yPos += 10
    }

    // Notas generales (si hay receta y hay notas)
    if (prescriptionMeds.length > 0 && notes) {
        yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
        doc.setFontSize(11)
        doc.setFont(undefined, 'bold')
        doc.text('Notas adicionales:', 20, yPos)
        yPos += PDF_LINE_HEIGHT
        doc.setFont(undefined, 'normal')
        const lines = doc.splitTextToSize(String(notes).substring(0, 400), 170)
        lines.forEach((line) => { doc.text(line, 20, yPos); yPos += PDF_LINE_HEIGHT })
        yPos += 4
    }

    // ——— Pie de página: firma y doctor responsable ———
    const hasVetData = vetData?.fullName || vetData?.cedulaProfesional || vetData?.registroMedico || vetData?.signatureDataUrl
    if (hasVetData) {
        yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
        doc.setLineWidth(0.3)
        doc.line(20, yPos, 190, yPos)
        yPos += 8
        doc.setFontSize(12)
        doc.setFont(undefined, 'bold')
        doc.setTextColor(44, 110, 145)
        doc.text('Veterinari@ responsable', 20, yPos)
        doc.setTextColor(0, 0, 0)
        doc.setFont(undefined, 'normal')
        doc.setFontSize(11)
        yPos += PDF_LINE_HEIGHT + 2
        if (vetData.fullName) { doc.text(`Nombre: ${String(vetData.fullName).substring(0, 60)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
        if (vetData.cedulaProfesional) { doc.text(`Cédula profesional: ${String(vetData.cedulaProfesional).substring(0, 50)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
        if (vetData.registroMedico) { doc.text(`Registro médico: ${String(vetData.registroMedico).substring(0, 50)}`, 20, yPos); yPos += PDF_LINE_HEIGHT }
        if (vetData.otherLegalInfo) {
            const lines = doc.splitTextToSize(String(vetData.otherLegalInfo).substring(0, 120), 170)
            lines.forEach((line) => { doc.text(line, 20, yPos); yPos += PDF_LINE_HEIGHT })
        }
        if (vetData.signatureDataUrl) {
            yPos = pdfCheckPage(doc, yPos, watermarkDataUrl)
            try {
                doc.addImage(vetData.signatureDataUrl, 'PNG', 20, yPos, 55, 28)
                doc.setFontSize(9)
                doc.text('Firma digital', 20, yPos + 32)
                yPos += 38
            } catch (e) {
                yPos += 6
            }
        }
        yPos += 6
    }

    doc.setFontSize(9)
    doc.setTextColor(150)
    doc.text('Foxy VMS - Cuidamos lo que más amas', 105, 285, null, null, 'center')
    const out = doc.output('datauristring')
    if (!out || typeof out !== 'string') return ''
    const base64 = out.includes(',') ? out.split(',')[1] : out
    return base64.replace(/\s/g, '') || ''
}

const Prescriptions = () => {
    const { tenantId, currentTenant } = useTenant();
    const { showSuccess, showError } = useToast();
    const [foxyLogoDataUrl, setFoxyLogoDataUrl] = useState(null);
    const [activeTab, setActiveTab] = useState('recipe'); // 'recipe' or 'care' (mantener para compatibilidad con prescripciones)
    const [patientName, setPatientName] = useState('');
    const [ownerName, setOwnerName] = useState(''); // For Display/PDF
    const [searchTerm, setSearchTerm] = useState(''); // For filtering
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const [selectedHistoryRow, setSelectedHistoryRow] = useState(null);
    const [viewingInvoice, setViewingInvoice] = useState(null); // Para el modal de vista de factura
    
    // Estados para los 4 bloques de facturación
    const [selectedPatientId, setSelectedPatientId] = useState('');
    
    // Bloque 1: Medicamentos
    const [medications, setMedications] = useState([{
        name: '',
        dosage: '',
        frequency: '',
        duration: '',
        inventory_id: null,
        sold_in_clinic: false,
        quantity: 1,
        sale_unit: 'unit'
    }]);
    const [pendingMedications, setPendingMedications] = useState([]);
    
    // Bloque 2: Servicios
    const [servicesToBill, setServicesToBill] = useState([{ service_id: '', quantity: 1 }]);
    const [pendingServices, setPendingServices] = useState([]);
    
    // Bloque 3: Exámenes Complementarios
    const [pendingLaboratoryTests, setPendingLaboratoryTests] = useState([]);
    
    // Bloque 4: Procedimientos Quirúrgicos
    const [pendingSurgicalProcedures, setPendingSurgicalProcedures] = useState([]);
    
    // Estados generales
    const [careInstructions, setCareInstructions] = useState('');
    const [notes, setNotes] = useState('');
    const [patientsList, setPatientsList] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [servicesList, setServicesList] = useState([]);
    const [savingToDb, setSavingToDb] = useState(false);
    const [sendingEmail, setSendingEmail] = useState(false);
    const [history, setHistory] = useState([]);
    const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
    const [invoicePrefill, setInvoicePrefill] = useState(null);

    const VET_DATA_KEY = 'foxy_vet_data';
    const [vetStaffList, setVetStaffList] = useState([]);
    const [vetData, setVetData] = useState({
        staffId: '',
        signatureDataUrl: '',
    });
    const vetSigCanvas = useRef(null);

    const sigCanvas = useRef({});

    // Cargar logo Foxy para el encabezado del PDF (esquina superior izquierda)
    useEffect(() => {
        fetch('/logo.png')
            .then((res) => res.ok ? res.blob() : null)
            .then((blob) => {
                if (!blob) return;
                const reader = new FileReader();
                reader.onloadend = () => setFoxyLogoDataUrl(reader.result);
                reader.readAsDataURL(blob);
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (!tenantId) return;
        try {
            const key = `${VET_DATA_KEY}_${tenantId}`;
            const raw = localStorage.getItem(key);
            if (raw) {
                const parsed = JSON.parse(raw);
                setVetData(prev => ({
                    staffId: parsed.staffId ?? prev.staffId,
                    signatureDataUrl: parsed.signatureDataUrl ?? prev.signatureDataUrl,
                }));
            }
        } catch (e) {
            logger.warn('Error cargando datos del veterinario:', e);
        }
    }, [tenantId]);

    useEffect(() => {
        if (!tenantId) return;
        const loadVetStaff = async () => {
            try {
                let data = null;
                let error = null;
                const isVetRole = (role) => {
                    const r = (role || '').toLowerCase().trim();
                    return r === 'veterinario' || r.startsWith('veterinario ') || r.startsWith('veterinario/');
                };
                const isActive = (s) => {
                    if (!s.status) return true;
                    const v = (s.status || '').toLowerCase();
                    return v === 'activo' || v === 'active';
                };
                let res = await getTenantQuery('staff', tenantId)
                    .select('id, name, role, specialty, status, license_number, license')
                    .order('name');
                data = res.data;
                error = res.error;
                if (error) {
                    res = await getTenantQuery('staff', tenantId)
                        .select('id, name, role, specialty, status')
                        .order('name');
                    data = res.data;
                    error = res.error;
                }
                if (error) {
                    res = await getTenantQuery('staff', tenantId)
                        .select('id, name, role, specialty')
                        .order('name');
                    data = res.data;
                    error = res.error;
                }
                if (error) {
                    logger.warn('Error cargando staff para veterinarios:', error);
                    return;
                }
                const filtered = (data || []).filter(s => isVetRole(s.role) && isActive(s));
                setVetStaffList(filtered);
            } catch (e) {
                logger.warn('Error cargando staff veterinarios:', e);
            }
        };
        loadVetStaff();
    }, [tenantId]);

    const handleSaveVetSignature = () => {
        if (vetSigCanvas.current && !vetSigCanvas.current.isEmpty()) {
            const dataUrl = vetSigCanvas.current.getTrimmedCanvas().toDataURL('image/png');
            setVetData(prev => {
                const next = { ...prev, signatureDataUrl: dataUrl };
                if (tenantId) {
                    try {
                        localStorage.setItem(`${VET_DATA_KEY}_${tenantId}`, JSON.stringify(next));
                    } catch (e) {}
                }
                return next;
            });
        }
    };

    const clearVetSignature = () => {
        if (vetSigCanvas.current) vetSigCanvas.current.clear();
        setVetData(prev => {
            const next = { ...prev, signatureDataUrl: '' };
            if (tenantId) {
                try {
                    localStorage.setItem(`${VET_DATA_KEY}_${tenantId}`, JSON.stringify(next));
                } catch (e) {}
            }
            return next;
        });
    };

    const TAX_RATE = 0.15;
    const getUnitPrice = (row) => {
        const v = row?.unit_price ?? row?.price ?? row?.cost ?? 0;
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
    };

    const getPatientDisplayFromId = (patientId) => {
        const p = patientsList.find(pp => pp.id === patientId);
        return p?.name || '—';
    };

    const generatePrescriptionPDF = ({
        type,
        patientDisplay,
        ownerDisplay,
        medicationsList,
        careText,
        notesText,
        signatureDataUrl,
        createdAt,
        fileName
    }) => {
        const doc = new jsPDF();

        // Header
        doc.setFillColor(44, 110, 145);
        doc.rect(0, 0, 210, 40, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(24);
        doc.text("Foxy VMS", 20, 25);
        doc.setFontSize(12);
        doc.text("Centro Veterinario Integral", 140, 20);
        doc.text("Dr. Alejandro Veterinario", 140, 26);
        doc.text("Ced. Prof. 12345678", 140, 32);

        // Datos del Paciente
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(12);
        const dateStr = formatDateDDMMYYYY(createdAt || new Date().toISOString());
        doc.text(`Fecha: ${dateStr} `, 20, 50);
        doc.text(`Paciente: ${patientDisplay || ''} `, 20, 60);
        doc.text(`Propietario: ${ownerDisplay || ''} `, 120, 60);

        doc.setLineWidth(0.5);
        doc.line(20, 65, 190, 65);

        let yPos = 80;

        if (type === 'recipe') {
            doc.setFontSize(16);
            doc.setTextColor(44, 110, 145);
            doc.text("RECETA MÉDICA", 105, 75, null, null, "center");

            doc.setTextColor(0, 0, 0);
            doc.setFontSize(12);

            (medicationsList || []).forEach((med, index) => {
                doc.setFont(undefined, 'bold');
                doc.text(`${index + 1}. ${med?.name || ''} `, 20, yPos);
                yPos += 7;
                doc.setFont(undefined, 'normal');
                doc.text(`   Dosis: ${med?.dosage || ''} `, 20, yPos);
                yPos += 7;
                doc.text(`   Frecuencia: ${med?.frequency || ''} `, 20, yPos);
                yPos += 7;
                doc.text(`   Duración: ${med?.duration || ''} `, 20, yPos);
                yPos += 15;
            });

            if (notesText) {
                yPos += 5;
                doc.setFont(undefined, 'bold');
                doc.text("Notas Adicionales:", 20, yPos);
                yPos += 7;
                doc.setFont(undefined, 'normal');
                const splitNotes = doc.splitTextToSize(notesText, 170);
                doc.text(splitNotes, 20, yPos);
                yPos += (splitNotes.length * 7) + 10;
            }
        } else {
            doc.setFontSize(16);
            doc.setTextColor(44, 110, 145);
            doc.text("INSTRUCCIONES DE CUIDADO", 105, 75, null, null, "center");

            doc.setTextColor(0, 0, 0);
            doc.setFontSize(12);
            yPos += 10;

            const splitInstructions = doc.splitTextToSize(careText || '', 170);
            doc.text(splitInstructions, 20, yPos);
            yPos += (splitInstructions.length * 7) + 20;
        }

        // Firma
        if (signatureDataUrl) {
            if (yPos > 240) {
                doc.addPage();
                yPos = 40;
            } else {
                yPos = Math.max(yPos, 220);
            }
            doc.addImage(signatureDataUrl, 'PNG', 75, yPos, 60, 30);
            doc.line(70, yPos + 30, 140, yPos + 30);
            doc.setFontSize(10);
            doc.text("Firma del Médico Veterinario", 105, yPos + 35, null, null, "center");
        }

        // Footer
        doc.setFontSize(9);
        doc.setTextColor(150);
        doc.text("Foxy VMS - Cuidamos lo que más amas", 105, 280, null, null, "center");
        doc.text("Tel: (555) 123-4567 | Av. Principal 123, Ciudad", 105, 285, null, null, "center");

        const safePatient = (patientDisplay || 'Paciente').replace(/[^a-zA-Z0-9._-]/g, '_');
        doc.save(fileName || (type === 'recipe' ? `Receta_${safePatient}.pdf` : `Cuidados_${safePatient}.pdf`));
    };

    useEffect(() => {
        if (!tenantId) return;

        // Optimización: Hacer todas las consultas en paralelo para reducir tiempo de carga
        const loadInitialData = async () => {
            try {
                const [patientsResult, inventoryResult, servicesResult] = await Promise.allSettled([
                    // Consulta 1: Pacientes
                    getTenantQuery('patients', tenantId)
                        .select('id, name, owner_name, owner_id')
                        .order('name'),
                    
                    // Consulta 2: Inventario
                    getTenantQuery('inventory', tenantId)
                        .select('id, name, category, stock, unit, price, cost, min_stock, status, units_per_box, loose_units, unit_price')
                        .order('name'),
                    
                    // Consulta 3: Servicios
                    getTenantQuery('services', tenantId)
                        .select('id, name, description, category, price, duration, status')
                        .order('name')
                ]);

                // Procesar resultados de pacientes
                if (patientsResult.status === 'fulfilled') {
                    const { data, error } = patientsResult.value;
                    if (data) setPatientsList(data);
                    if (error) logger.error("Error fetching patients:", error);
                }

                // Procesar resultados de inventario
                if (inventoryResult.status === 'fulfilled') {
                    const { data, error } = inventoryResult.value;
                    if (error) {
                        logger.error("Error fetching inventory:", error);
                        setInventoryItems([]);
                    } else if (data) {
                        const normalizedItems = data.map(item => {
                            // Normalizar units_per_box: asegurar que sea un número válido
                            let unitsPerBox = 1;
                            if (item.units_per_box !== null && item.units_per_box !== undefined && item.units_per_box !== '') {
                                const parsed = Number(item.units_per_box);
                                unitsPerBox = (!isNaN(parsed) && parsed > 0) ? parsed : 1;
                            }
                            
                            // Normalizar unit_price: puede ser null o un número válido
                            let unitPrice = null;
                            if (item.unit_price !== null && item.unit_price !== undefined && item.unit_price !== '') {
                                const parsed = Number(item.unit_price);
                                unitPrice = (!isNaN(parsed) && parsed > 0) ? parsed : null;
                            }
                            
                            return {
                                ...item,
                                cost: item.cost || 0,
                                min_stock: item.min_stock || 10,
                                units_per_box: unitsPerBox,
                                loose_units: item.loose_units || 0,
                                unit_price: unitPrice
                            };
                        });
                        
                        // Log para verificar que units_per_box se está cargando correctamente
                        const boxItems = normalizedItems.filter(item => item.unit === 'Caja');
                        logger.debug('📦 Productos en Caja cargados:', boxItems.length);
                        boxItems.forEach(item => {
                            logger.debug('📦 Producto:', {
                                nombre: item.name,
                                units_per_box_raw: data.find(d => d.id === item.id)?.units_per_box,
                                units_per_box_normalizado: item.units_per_box,
                                unit_price_raw: data.find(d => d.id === item.id)?.unit_price,
                                unit_price_normalizado: item.unit_price
                            });
                        });
                        
                        setInventoryItems(normalizedItems);
                    }
                } else {
                    setInventoryItems([]);
                }

                // Procesar resultados de servicios
                if (servicesResult.status === 'fulfilled') {
                    const { data, error } = servicesResult.value;
                    if (error) {
                        logger.error("Error fetching services:", error);
                        setServicesList([]);
                    } else {
                        const rows = data || [];
                        const filtered = rows.filter(s => !('status' in s) || s.status === 'Activo');
                        setServicesList(filtered);
                    }
                } else {
                    setServicesList([]);
                }
            } catch (err) {
                logger.error("Error cargando datos iniciales:", err);
            }
        };

        loadInitialData();

        const onInventoryChanged = () => {
            if (tenantId) {
                // Recargar solo inventario cuando cambie (incluir campos necesarios)
                getTenantQuery('inventory', tenantId)
                    .select('id, name, category, stock, unit, price, status, cost, min_stock, units_per_box, loose_units, unit_price')
                    .order('name')
                    .then(({ data, error }) => {
                        if (!error && data) {
                            setInventoryItems(data.map(item => ({
                                ...item,
                                cost: item.cost || 0,
                                min_stock: item.min_stock || 10,
                                units_per_box: item.units_per_box || 1,
                                loose_units: item.loose_units || 0,
                                unit_price: item.unit_price || null
                            })));
                        }
                    });
            }
        };
        window.addEventListener('foxy:inventory-changed', onInventoryChanged);

        const fetchHistory = async () => {
            // Optimización: Cargar prescripciones y facturas en paralelo
            try {
                // Consulta paralela de prescripciones y facturas
                const [prescriptionsResult, invoicesResult] = await Promise.allSettled([
                    // Prescripciones
                    supabase
                        .from('prescriptions')
                        .select('id, patient_id, owner_name, type, created_at, notes')
                        .order('created_at', { ascending: false })
                        .limit(25),
                    
                    // Facturas
                    supabase
                        .from('invoices')
                        .select(`
                            id,
                            patient_id,
                            invoice_number,
                            subtotal,
                            tax,
                            total,
                            payment_method,
                            created_at,
                            invoice_items (
                                id,
                                item_name,
                                item_type,
                                quantity,
                                unit_price,
                                line_total
                            )
                        `)
                        .order('created_at', { ascending: false })
                        .limit(25)
                ]);

                let prescriptionsData = null;
                let prescriptionsError = null;
                let invoicesData = null;
                let invoicesError = null;

                // Procesar prescripciones
                if (prescriptionsResult.status === 'fulfilled') {
                    const { data, error } = prescriptionsResult.value;
                    if (error) {
                        prescriptionsError = error;
                        logger.warn('Error cargando prescripciones:', error.message);
                    } else if (data && data.length > 0) {
                        // Enriquecer con nombres de pacientes en paralelo
                        const patientIds = [...new Set(data.map(p => p.patient_id).filter(Boolean))];
                        
                        if (patientIds.length > 0) {
                            const { data: patientsData } = await getTenantQuery('patients', tenantId)
                                .select('id, name')
                                .in('id', patientIds);
                            
                            const patientsMap = {};
                            (patientsData || []).forEach(p => {
                                patientsMap[p.id] = p.name;
                            });
                            
                            prescriptionsData = data.map(p => ({
                                ...p,
                                patient_name: patientsMap[p.patient_id] || 'Paciente desconocido'
                            }));
                        } else {
                            prescriptionsData = data.map(p => ({
                                ...p,
                                patient_name: 'Paciente desconocido'
                            }));
                        }
                    } else {
                        prescriptionsData = [];
                    }
                }

                // Procesar facturas
                if (invoicesResult.status === 'fulfilled') {
                    const { data, error } = invoicesResult.value;
                    invoicesData = data;
                    invoicesError = error;
                }
                
                // Combinar y formatear datos
                const combinedHistory = [];
                
                // Agregar prescripciones
                if (prescriptionsData) {
                    prescriptionsData.forEach(p => {
                        combinedHistory.push({
                            ...p,
                            record_type: 'prescription',
                            display_type: p.type === 'recipe' ? 'Receta' : 'Cuidados'
                        });
                    });
                }
                
                // Agregar facturas
                if (invoicesData) {
                    invoicesData.forEach(inv => {
                        combinedHistory.push({
                            ...inv,
                            record_type: 'invoice',
                            display_type: 'Factura',
                            invoice_number: inv.invoice_number || `FAC-${inv.id.substring(0, 8)}`
                        });
                    });
                }
                
                // Ordenar por fecha (más recientes primero)
                combinedHistory.sort((a, b) => {
                    const dateA = new Date(a.created_at);
                    const dateB = new Date(b.created_at);
                    return dateB - dateA;
                });
                
                setHistory(combinedHistory.slice(0, 50)); // Mostrar hasta 50 registros
                
                if (prescriptionsError) logger.error("Error fetching prescriptions:", prescriptionsError);
                if (invoicesError) logger.error("Error fetching invoices:", invoicesError);
            } catch (err) {
                logger.error("Error cargando historial:", err);
            }
        };
        fetchHistory();
        fetchPendingInvoiceItems();
        
        // Escuchar eventos de facturación creada y items pendientes agregados
        const onInvoiceCreated = () => {
            fetchHistory();
            fetchPendingInvoiceItems();
        };
        const onPendingItemAdded = () => {
            fetchPendingInvoiceItems();
        };
        const onPendingItemRemoved = () => {
            fetchPendingInvoiceItems();
        };
        
        window.addEventListener('foxy:invoice-created', onInvoiceCreated);
        window.addEventListener('foxy:pending-invoice-item-added', onPendingItemAdded);
        window.addEventListener('foxy:pending-invoice-item-removed', onPendingItemRemoved);
        
        return () => {
            window.removeEventListener('foxy:inventory-changed', onInventoryChanged);
            window.removeEventListener('foxy:invoice-created', onInvoiceCreated);
            window.removeEventListener('foxy:pending-invoice-item-added', onPendingItemAdded);
            window.removeEventListener('foxy:pending-invoice-item-removed', onPendingItemRemoved);
        };
    }, []);

    // Cargar items pendientes de facturación
    const fetchPendingInvoiceItems = async () => {
        try {
            const { data, error } = await getTenantQuery('pending_invoice_items', tenantId)
                .select('id, patient_id, item_category, source_table, source_id, item_name, item_description, quantity, unit_price, total_price, status, metadata, created_at')
                .eq('status', 'pending')
                .order('created_at', { ascending: false });
            
            if (error) {
                if (isTableOrRelationNotFound(error)) {
                    logger.warn('⚠️ Tabla pending_invoice_items no encontrada. Ejecuta el script SQL: supabase_pending_invoice_items_schema.sql');
                    setPendingMedications([]);
                    setPendingServices([]);
                    setPendingLaboratoryTests([]);
                    setPendingSurgicalProcedures([]);
                    return;
                }
                throw error;
            }
            
            // Separar por categoría
            const medications = (data || []).filter(item => item.item_category === 'medication');
            const services = (data || []).filter(item => item.item_category === 'service');
            let laboratoryTests = (data || []).filter(item => item.item_category === 'laboratory_test');
            let surgicalProcedures = (data || []).filter(item => item.item_category === 'surgical_procedure');

            // Excluir ítems huérfanos: exámenes/procedimientos ya eliminados en expedientes (el registro origen ya no existe)
            if (laboratoryTests.length > 0) {
                const labSourceIds = [...new Set(laboratoryTests.map(i => i.source_id).filter(Boolean))];
                const { data: existingLab } = await supabase.from('laboratory_tests').select('id').in('id', labSourceIds);
                const existingLabIds = new Set((existingLab || []).map(r => r.id));
                laboratoryTests = laboratoryTests.filter(i => existingLabIds.has(i.source_id));
            }
            if (surgicalProcedures.length > 0 && tenantId) {
                const surgSourceIds = [...new Set(surgicalProcedures.map(i => i.source_id).filter(Boolean))];
                const res = await getTenantQuery('surgical_procedures', tenantId).select('id').in('id', surgSourceIds);
                const existingSurgData = res?.data ?? [];
                const existingSurgIds = new Set((existingSurgData || []).map(r => r.id));
                surgicalProcedures = surgicalProcedures.filter(i => existingSurgIds.has(i.source_id));
            }

            logger.debug('📊 Items pendientes cargados:', {
                medications: medications.length,
                services: services.length,
                laboratoryTests: laboratoryTests.length,
                surgicalProcedures: surgicalProcedures.length,
                total: data?.length || 0
            });
            
            setPendingMedications(medications);
            setPendingServices(services);
            setPendingLaboratoryTests(laboratoryTests);
            setPendingSurgicalProcedures(surgicalProcedures);
        } catch (error) {
            logger.error('Error cargando items pendientes de facturación:', error);
            setPendingMedications([]);
            setPendingServices([]);
            setPendingLaboratoryTests([]);
            setPendingSurgicalProcedures([]);
        }
    };

    // Derived list of unique owners for autocomplete - Memoizado para evitar recálculos
    const uniqueOwners = useMemo(() => 
        [...new Set(patientsList.map(p => p.owner_name).filter(Boolean))].sort(),
        [patientsList]
    );

    // Memoizar funciones de manejo para evitar recreaciones innecesarias
    const handlePatientSelect = useCallback((selectedName) => {
        setPatientName(selectedName);
        const patient = patientsList.find(p => p.name === selectedName);
        if (patient) {
            setOwnerName(patient.owner_name || '');
            setSelectedPatientId(patient.id);
            // We do NOT update searchTerm here to avoid hiding the selected patient from the list immediately
            // But we keep the list filtered if it was already filtered.
        } else {
            setOwnerName('');
            setSelectedPatientId('');
        }
    }, [patientsList]);

    const handleOwnerNameChange = useCallback((valueOrEvent) => {
        const value = typeof valueOrEvent === 'string' ? valueOrEvent : valueOrEvent?.target?.value;
        setOwnerName(value);
        setSearchTerm(value); // Sync search with owner name typing

        // Auto-select if there's only one patient for this exact owner?
        // Un-select patient if the name changes to avoid mismatch
        if (patientName) {
            const currentPatient = patientsList.find(p => p.name === patientName);
            if (currentPatient && currentPatient.owner_name !== value) {
                // Keep patient selected only if fuzzy match? No, let's keep it simple.
            }
        }
    }, [patientName, patientsList]);

    const performSearch = useCallback(() => {
        if (!debouncedSearchTerm) return;

        const matches = patientsList.filter(p =>
            (p.owner_name && p.owner_name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()))
        );

        if (matches.length > 0) {
            // Auto-select the first match
            const bestMatch = matches[0];
            setPatientName(bestMatch.name);
            setOwnerName(bestMatch.owner_name || '');
        }
    }, [debouncedSearchTerm, patientsList]);

    const handleKeyDown = useCallback((e) => {
        if (e.key === 'Enter') {
            performSearch();
        }
    }, [performSearch]);

    // Funciones para manejar medicamentos
    const addMedication = () => {
        setMedications([...medications, {
            name: '',
            dosage: '',
            frequency: '',
            duration: '',
            inventory_id: null,
            sold_in_clinic: false,
            quantity: 1,
            sale_unit: 'unit'
        }]);
    };

    const updateMedication = (index, field, value) => {
        logger.debug('📝 updateMedication llamado:', {
            index,
            field,
            value,
            'med_antes': medications[index],
            'medicamentos_length': medications.length
        });
        
        const newMeds = [...medications];
        
        // Asegurar que el objeto existe
        if (!newMeds[index]) {
            logger.error('❌ ERROR: Índice fuera de rango:', index);
            return;
        }
        
        // Asegurar que sale_unit existe si es un campo relacionado
        if (field === 'sale_unit' && !('sale_unit' in newMeds[index])) {
            logger.warn('⚠️ sale_unit no existe en el objeto, inicializando...');
            newMeds[index].sale_unit = 'box';
        }
        
        newMeds[index][field] = value;
        
        logger.debug('📝 Después de actualizar:', {
            index,
            field,
            value,
            'med_despues': newMeds[index],
            'sale_unit_actualizado': newMeds[index].sale_unit
        });
        
        // Si se selecciona un medicamento del inventario, actualizar el nombre
        if (field === 'inventory_id' && value) {
            const selectedItem = inventoryItems.find(item => item.id === value);
            if (selectedItem) {
                newMeds[index].name = selectedItem.name;
                // Por defecto: si es Caja, vender por Caja; si no, por Unidad
                newMeds[index].sale_unit = selectedItem.unit === 'Caja' ? 'box' : 'unit';
                logger.debug('📦 Producto del inventario seleccionado:', {
                    nombre: selectedItem.name,
                    unit: selectedItem.unit,
                    sale_unit_asignado: newMeds[index].sale_unit
                });
            }
        }

        // Validación: para vender por unidad cuando el producto es Caja, se requiere precio de caja
        // El precio por unidad se calculará automáticamente si no está configurado
        if (field === 'sale_unit') {
            const currentInvId = newMeds[index].inventory_id;
            const selectedItem = currentInvId ? inventoryItems.find(item => item.id === currentInvId) : null;
            
            logger.debug('🔄 Cambio de sale_unit en Prescripciones:', {
                field,
                value,
                index,
                producto: selectedItem?.name,
                unit: selectedItem?.unit,
                precio_caja: selectedItem?.price,
                unidades_por_caja: selectedItem?.units_per_box,
                'med_actual': newMeds[index]
            });
            
            // Asegurar que sale_unit se actualiza SIEMPRE
            newMeds[index].sale_unit = value;
            
            if (value === 'unit' && selectedItem?.unit === 'Caja') {
                const unitsPerBox = selectedItem.units_per_box !== null && selectedItem.units_per_box !== undefined 
                    ? Number(selectedItem.units_per_box) 
                    : 1;
                const unitPrice = selectedItem.unit_price !== null && selectedItem.unit_price !== undefined 
                    ? Number(selectedItem.unit_price) 
                    : null;
                
                // Verificar si hay precio de caja disponible
                const priceValue = selectedItem.price !== null && selectedItem.price !== undefined 
                    ? Number(selectedItem.price) 
                    : null;
                const hasPrice = priceValue !== null && !isNaN(priceValue) && priceValue > 0;
                
                const hasValidUnitsPerBox = Number.isFinite(unitsPerBox) && unitsPerBox > 1;
                const hasValidUnitPrice = unitPrice !== null && Number.isFinite(unitPrice) && unitPrice > 0;
                
                // Calcular precio unitario esperado
                const expectedUnitPrice = hasPrice && hasValidUnitsPerBox 
                    ? (priceValue / unitsPerBox) 
                    : null;
                
                logger.debug('💰 Validación de venta por unidad:', {
                    producto: selectedItem.name,
                    precioCaja: priceValue,
                    unidadesPorCaja: unitsPerBox,
                    precioUnitarioEsperado: expectedUnitPrice,
                    tienePrecioCaja: hasPrice,
                    tieneUnidadesPorCaja: hasValidUnitsPerBox,
                    puedeVenderPorUnidad: hasValidUnitsPerBox || hasValidUnitPrice || hasPrice,
                    'sale_unit_actualizado': newMeds[index].sale_unit
                });
                
                // Permitir venta si tiene precio de caja, units_per_box > 1, o unit_price configurado
                if (!hasValidUnitsPerBox && !hasValidUnitPrice && !hasPrice) {
                    alert(`⚠️ No se puede vender "${selectedItem.name}" por UNIDAD porque no tiene "Precio de Venta" configurado.\n\nPor favor, edita el producto en Inventario y configura el precio de venta.`);
                    newMeds[index].sale_unit = 'box';
                }
            }
            
            logger.debug('✅ Estado final después de actualizar sale_unit:', {
                index,
                sale_unit: newMeds[index].sale_unit,
                'med_completo': newMeds[index]
            });
        }
        
        logger.debug('💾 Llamando setMedications con:', {
            length: newMeds.length,
            'med_en_index': newMeds[index],
            'sale_unit': newMeds[index]?.sale_unit
        });
        
        setMedications(newMeds);
    };

    const addServiceRow = () => {
        setServicesToBill(prev => [...prev, { service_id: '', quantity: 1 }]);
    };

    const updateServiceRow = (index, field, value) => {
        const next = [...servicesToBill];
        next[index] = { ...next[index], [field]: value };
        setServicesToBill(next);
    };

    const removeServiceRow = (index) => {
        setServicesToBill(prev => prev.filter((_, i) => i !== index));
    };

    const openInvoiceFromPrescription = () => {
        const patient = patientsList.find(p => p.name === patientName);
        if (!patient) {
            showError('Selecciona un paciente para facturar.');
            return;
        }

        const billedMeds = medications
            .filter(m => m.inventory_id && m.sold_in_clinic)
            .map(m => {
                const item = inventoryItems.find(i => i.id === m.inventory_id);
                if (!item) return null;
                const unitsPerBox = Number(item.units_per_box || 1);
                const saleUnit = (item.unit === 'Caja') ? (m.sale_unit || 'box') : 'unit';
                if (item.unit === 'Caja' && saleUnit === 'unit') {
                    const unitPrice = Number(item.unit_price || 0);
                    const priceValue = Number(item.price || 0);
                    const hasPrice = Number.isFinite(priceValue) && priceValue > 0;
                    const hasValidUnitsPerBox = Number.isFinite(unitsPerBox) && unitsPerBox > 1;
                    const hasValidUnitPrice = Number.isFinite(unitPrice) && unitPrice > 0;
                    
                    // Permitir venta si tiene precio de caja, units_per_box > 1, o unit_price configurado
                    if (!hasValidUnitsPerBox && !hasValidUnitPrice && !hasPrice) {
                        alert(`⚠️ No se puede vender "${item.name}" por UNIDAD porque no tiene "Precio de Venta" configurado.\n\nPor favor, edita el producto en Inventario y configura el precio de venta.`);
                        return null;
                    }
                }
                // Calcular precio por unidad: usar unit_price si está configurado, si no calcular con fórmula
                const unitPriceForInvoice = (saleUnit === 'unit' && item.unit === 'Caja')
                    ? (() => {
                        const priceValue = Number(item.price || 0);
                        const unitsPerBoxValue = Math.max(unitsPerBox, 1);
                        // Verificar si unit_price está configurado y es válido (no null, no undefined, no vacío, > 0)
                        const configuredUnitPrice = item.unit_price !== null && 
                                                   item.unit_price !== undefined && 
                                                   item.unit_price !== '' &&
                                                   Number(item.unit_price) > 0
                            ? Number(item.unit_price)
                            : null;
                        
                        // Si unit_price está configurado, usarlo; si no, calcular con fórmula
                        const calculatedPrice = configuredUnitPrice !== null
                            ? configuredUnitPrice
                            : (priceValue / unitsPerBoxValue);
                        
                        logger.debug('💰 Prescripciones - Calculando precio unitario para factura:', {
                            producto: item.name,
                            precioCaja: priceValue,
                            unidadesPorCaja: unitsPerBoxValue,
                            unit_price_raw: item.unit_price,
                            unit_price_configurado: configuredUnitPrice,
                            usando_unit_price_configurado: configuredUnitPrice !== null,
                            precio_calculado: calculatedPrice,
                            formula_usada: configuredUnitPrice !== null ? 'unit_price configurado' : `${priceValue} / ${unitsPerBoxValue}`
                        });
                        
                        return calculatedPrice;
                    })()
                    : null;
                
                // CRÍTICO: Si es venta por unidad, NO incluir price (precio de caja)
                // Solo incluir unit_price calculado
                if (saleUnit === 'unit' && item.unit === 'Caja') {
                    const itemToReturn = {
                        id: item.id,
                        name: item.name,
                        category: item.category,
                        stock: item.stock,
                        unit: item.unit,
                        cost: item.cost,
                        min_stock: item.min_stock,
                        status: item.status,
                        quantity: m.quantity || 1,
                        item_type: 'product',
                        sale_unit: saleUnit,
                        unit_price: unitPriceForInvoice, // Precio calculado por unidad
                        box_price: item.price, // Precio de caja para referencia (NO usar como precio)
                        units_per_box: unitsPerBox, // Unidades por caja para referencia
                        display_name: `${item.name} (Unidad)`
                        // NO incluir 'price' para evitar confusión
                    };
                    
                    logger.debug('💾 Prescripciones - Item para factura (venta por unidad):', {
                        nombre: itemToReturn.name,
                        sale_unit: itemToReturn.sale_unit,
                        unit_price: itemToReturn.unit_price,
                        box_price: itemToReturn.box_price,
                        'tiene_price': 'price' in itemToReturn,
                        'objeto_completo': itemToReturn
                    });
                    
                    return itemToReturn;
                }
                
                // Venta por caja o producto normal: usar objeto completo
                return {
                    ...item,
                    quantity: m.quantity || 1,
                    item_type: 'product',
                    sale_unit: saleUnit,
                    unit_price: unitPriceForInvoice,
                    display_name: item.unit === 'Caja'
                        ? `${item.name} (${saleUnit === 'unit' ? 'Unidad' : 'Caja'})`
                        : item.name
                };
            })
            .filter(Boolean);

        const billedServices = servicesToBill
            .filter(s => s.service_id)
            .map(s => {
                const svc = servicesList.find(x => x.id === s.service_id);
                if (!svc) return null;
                return {
                    ...svc,
                    quantity: s.quantity || 1,
                    item_type: 'service'
                };
            })
            .filter(Boolean);

        // Incluir items pendientes de exámenes y procedimientos del paciente seleccionado
        const billedLabTests = pendingLaboratoryTests
            .filter(item => item.patient_id === patient.id)
            .map(item => ({
                id: `lab-test-${item.id}`,
                name: item.item_name,
                price: parseFloat(item.unit_price || 0),
                item_type: 'service',
                quantity: item.quantity || 1,
                display_name: item.item_name,
                source_table: 'pending_invoice_items',
                source_id: item.id
            }));

        const billedSurgeries = pendingSurgicalProcedures
            .filter(item => item.patient_id === patient.id)
            .map(item => ({
                id: `surgery-${item.id}`,
                name: item.item_name,
                price: parseFloat(item.unit_price || 0),
                item_type: 'service',
                quantity: item.quantity || 1,
                display_name: item.item_name,
                source_table: 'pending_invoice_items',
                source_id: item.id
            }));

        const items = [...billedMeds, ...billedServices, ...billedLabTests, ...billedSurgeries];
        if (items.length === 0) {
            showError('No hay items seleccionados para facturar.');
            return;
        }

        setInvoicePrefill({
            patient_id: patient.id,
            items,
            payment_method: 'Efectivo',
            notes: notes || ''
        });
        setIsInvoiceOpen(true);
    };

    // Nota: el descuento de stock se hace al finalizar la factura (no al marcar el checkbox),
    // así el checkbox siempre refleja la intención del usuario y evitamos descuentos “fantasma”.

    const removeMedication = (index) => {
        const newMeds = medications.filter((_, i) => i !== index);
        setMedications(newMeds);
    };

    const clearSignature = () => {
        if (sigCanvas.current && typeof sigCanvas.current.clear === 'function') sigCanvas.current.clear();
    };

    const deleteHistoryItem = async (row) => {
        if (!confirm(`¿Estás seguro de que deseas eliminar este ${row.record_type === 'invoice' ? 'registro de factura' : 'registro de prescripción'}?`)) {
            return;
        }

        try {
            if (row.record_type === 'invoice') {
                // Eliminar factura
                const { error } = await deleteWithTenant('invoices', row.id, tenantId);
                if (error) throw error;
            } else {
                // Eliminar prescripción - intentar con tenant_id primero
                try {
                    const { error } = await deleteWithTenant('prescriptions', row.id, tenantId);
                    if (error) throw error;
                } catch (tenantErr) {
                    // Si falla, intentar sin tenant_id
                    const { error } = await supabase
                        .from('prescriptions')
                        .delete()
                        .eq('id', row.id);
                    if (error) throw error;
                }
            }

            // Actualizar el historial local
            setHistory(prev => prev.filter(item => item.id !== row.id));
            alert('Registro eliminado correctamente.');
        } catch (error) {
            logger.error('Error al eliminar:', error);
            showError('Error al eliminar el registro: ' + error.message);
        }
    };

    const deletePendingInvoiceItem = async (itemId, itemCategory) => {
        if (!confirm('¿Estás seguro de que deseas eliminar este item pendiente de facturación?')) {
            return;
        }

        try {
            const { error } = await deleteWithTenant('pending_invoice_items', itemId, tenantId);
            
            if (error) throw error;

            // Actualizar el estado local según la categoría
            if (itemCategory === 'laboratory_test') {
                setPendingLaboratoryTests(prev => prev.filter(item => item.id !== itemId));
            } else if (itemCategory === 'surgical_procedure') {
                setPendingSurgicalProcedures(prev => prev.filter(item => item.id !== itemId));
            } else if (itemCategory === 'medication') {
                setPendingMedications(prev => prev.filter(item => item.id !== itemId));
            } else if (itemCategory === 'service') {
                setPendingServices(prev => prev.filter(item => item.id !== itemId));
            }

            showSuccess('Item eliminado correctamente.');
        } catch (error) {
            logger.error('Error al eliminar item pendiente:', error);
            showError('Error al eliminar el item: ' + error.message);
        }
    };

    const resetForm = () => {
        setPatientName('');
        setOwnerName('');
        setSearchTerm('');
        setSelectedHistoryRow(null);
        setMedications([{
            name: '',
            dosage: '',
            frequency: '',
            duration: '',
            inventory_id: null,
            sold_in_clinic: false,
            quantity: 1,
            sale_unit: 'unit'
        }]);
        setServicesToBill([{ service_id: '', quantity: 1 }]);
        setInvoicePrefill(null);
        setIsInvoiceOpen(false);
        setCareInstructions('');
        setNotes('');
        clearSignature();
    };

    const saveToDatabase = async () => {
        const patient = patientsList.find(p => p.name === patientName);
        if (!patient) {
            showError('Selecciona un paciente válido para guardar.');
            return;
        }

        setSavingToDb(true);
        try {
            const signatureData = (sigCanvas.current && typeof sigCanvas.current.getTrimmedCanvas === 'function' && !sigCanvas.current.isEmpty())
                ? sigCanvas.current.getTrimmedCanvas().toDataURL('image/png')
                : (vetData.signatureDataUrl || null);

            const payload = {
                patient_id: patient.id,
                owner_name: ownerName || patient.owner_name || null,
                type: activeTab,
                medications: activeTab === 'recipe' ? medications : null,
                care_instructions: activeTab === 'care' ? careInstructions : null,
                notes: notes || null,
                signature_data: signatureData
            };

            // Optimizado: solo campos necesarios para el historial
            // Nota: la tabla no tiene patient_name, se obtiene del paciente
            const { data, error } = await supabase
                .from('prescriptions')
                .insert([payload])
                .select('id, patient_id, owner_name, type, created_at, notes')
                .single();

            if (error) throw error;

            // Enriquecer con nombre del paciente
            const enrichedData = {
                ...data,
                patient_name: patient.name || 'Paciente desconocido'
            };

            // refrescar historial local
            setHistory(prev => [enrichedData, ...prev].slice(0, 25));
            showSuccess('Guardado en historial.');
        } catch (error) {
            showError('Error al guardar en historial: ' + error.message);
        } finally {
            setSavingToDb(false);
        }
    };

    // Generación de PDF
    const generatePDF = () => {
        const signatureData = (sigCanvas.current && typeof sigCanvas.current.getTrimmedCanvas === 'function' && !sigCanvas.current.isEmpty())
            ? sigCanvas.current.getTrimmedCanvas().toDataURL('image/png')
            : (vetData.signatureDataUrl || selectedHistoryRow?.signature_data || null);

        generatePrescriptionPDF({
            type: activeTab,
            patientDisplay: patientName,
            ownerDisplay: ownerName,
            medicationsList: activeTab === 'recipe' ? medications : null,
            careText: activeTab === 'care' ? careInstructions : null,
            notesText: notes || '',
            signatureDataUrl: signatureData,
            createdAt: selectedHistoryRow?.created_at || null
        });
    };

    const handleSendByEmail = async () => {
        if (!selectedPatientId) {
            showError('Seleccione un paciente para enviar la receta o instrucciones por correo.');
            return;
        }
        const patient = patientsList.find(p => p.id === selectedPatientId);
        if (!patient) {
            showError('No se encontró el paciente seleccionado.');
            return;
        }
        if (!patient.owner_id) {
            alert('El paciente no tiene dueño registrado en el sistema. Agregue el dueño en Pacientes para poder enviar por correo.');
            return;
        }
        let ownerEmail = null;
        try {
            const { data: owner, error } = await getTenantQuery('owners', tenantId)
                .select('email')
                .eq('id', patient.owner_id)
                .maybeSingle();
            if (error) throw error;
            ownerEmail = owner?.email?.trim() || null;
        } catch (e) {
            logger.error('Error obteniendo email del dueño:', e);
            showError('Error al obtener el correo del dueño. Intente de nuevo.');
            return;
        }
        if (!ownerEmail) {
            showError('El dueño no tiene correo electrónico registrado. Agregue el email del dueño en Pacientes.');
            return;
        }
        const prescriptionMeds = medications
            .filter(m => (m.name || m.inventory_id) && !m.sold_in_clinic)
            .map(m => ({ name: m.name, dosage: m.dosage, frequency: m.frequency, duration: m.duration }));
        const allLineItems = [...billableProducts, ...billableServices, ...billableLabTests, ...billableSurgeries];
        const hasReceta = prescriptionMeds.length > 0;
        const hasFactura = allLineItems.length > 0;
        if (!hasReceta && !hasFactura) {
            showError('Agregue al menos un medicamento (receta o vendido en clínica), servicio, examen o procedimiento para enviar por correo.');
            return;
        }
        const dateStr = formatDateDDMMYYYY(new Date().toISOString());
        const invoiceMedications = billableProducts.map((bp) => {
            const med = medications.find(m => m.inventory_id === bp.id && m.sold_in_clinic);
            return {
                ...bp,
                dosage: med?.dosage,
                frequency: med?.frequency,
                duration: med?.duration,
            };
        });
        const invoiceServices = billableServices.map((s) => {
            const svc = servicesList.find(x => x.id === s.id);
            return { ...s, description: svc?.description };
        });
        const invoiceLabTestsWithDesc = billableLabTests.map((item) => {
            const raw = pendingLaboratoryTests.find(p => p.id === item.id);
            return { ...item, item_description: raw?.item_description };
        });
        const invoiceSurgeriesWithDesc = billableSurgeries.map((item) => {
            const raw = pendingSurgicalProcedures.find(p => p.id === item.id);
            return { ...item, item_description: raw?.item_description };
        });
        const bodyHtml = `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                <p>Estimado/a <strong>${(patient.owner_name || ownerName || '').replace(/</g, '&lt;')}</strong>,</p>
                <p>Adjunto encontrará el detalle de la factura/receta correspondiente al paciente <strong>${(patientName || patient.name || '').replace(/</g, '&lt;')}</strong> (fecha: ${dateStr}).</p>
                <p>Incluye: medicamentos, servicios, exámenes complementarios y procedimientos quirúrgicos.</p>
                <p style="margin-top: 1.5rem; color: #666; font-size: 0.9rem;">Este es un mensaje automático de Foxy VMS. Por favor no responda a este correo.</p>
            </div>`;
        setSendingEmail(true);
        try {
            const pdfBase64 = await generateRecetaFacturaPDFAsBase64({
                clinicName: currentTenant?.name ?? '',
                clinicLogoUrl: currentTenant?.logo_url ?? '',
                foxyLogoDataUrl: foxyLogoDataUrl ?? null,
                patientDisplay: patientName || patient.name,
                ownerDisplay: ownerName || patient.owner_name,
                ownerEmail: ownerEmail ?? '',
                dateStr,
                prescriptionMeds,
                invoiceMedications,
                invoiceServices,
                invoiceLabTests: invoiceLabTestsWithDesc,
                invoiceSurgeries: invoiceSurgeriesWithDesc,
                notes,
                careInstructions,
                subtotal: billSubtotal,
                tax: billTax,
                total: billTotal,
                vetData: (() => {
                    const staff = vetStaffList.find(s => s.id === vetData.staffId);
                    return {
                        fullName: staff?.name ?? '',
                        cedulaProfesional: staff?.license_number ?? '',
                        registroMedico: staff?.license ?? '',
                        otherLegalInfo: staff?.specialty ?? '',
                        signatureDataUrl: vetData.signatureDataUrl ?? '',
                    };
                })(),
            });
            const result = await sendEmail({
                tenant_id: tenantId,
                to_email: ownerEmail,
                to_name: patient.owner_name || ownerName,
                subject: 'Factura / Receta - Foxy VMS',
                html: bodyHtml,
                email_type: 'custom',
                patient_id: patient.id,
                attachments: [{ filename: 'Factura.pdf', content_base64: pdfBase64 }],
            });
            if (result.success) {
                showSuccess('Factura enviada por correo correctamente. El PDF se ha adjuntado.');
            } else {
                const errorMsg = result.error || 'Error desconocido';
                const smtpHint = /SMTP|configuración de correo/i.test(errorMsg)
                    ? '\n\n👉 Configura tu correo en Preferencias → Configuración avanzada de correo.'
                    : '';
                const openMailto = window.confirm(
                    'No se pudo enviar el correo automáticamente: ' + errorMsg + smtpHint + '\n\n¿Desea abrir su cliente de correo para enviar manualmente? (Deberá adjuntar el PDF de la factura usted mismo.)'
                );
                if (openMailto && ownerEmail) {
                    const subject = encodeURIComponent('Factura / Receta - Foxy VMS');
                    const bodyText = `Paciente: ${patientName || patient.name || ''}\nPropietario: ${ownerName || patient.owner_name || ''}\nFecha: ${dateStr}\n\nAdjunte el PDF de la factura descargado desde la app.\n\n---\nFoxy VMS.`;
                    window.location.href = `mailto:${ownerEmail}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
                }
            }
        } catch (err) {
            logger.error('Error enviando correo:', err);
            const openMailto = window.confirm(
                'Error al enviar el correo: ' + (err.message || 'Error desconocido') + '\n\n¿Desea abrir su cliente de correo para enviar manualmente?'
            );
            if (openMailto && ownerEmail) {
                const subject = encodeURIComponent('Factura / Receta - Foxy VMS');
                const bodyText = `Paciente: ${patientName || patient.name || ''}\nPropietario: ${ownerName || patient.owner_name || ''}\nFecha: ${dateStr}\n\nAdjunte el PDF de la factura.\n\n---\nFoxy VMS.`;
                window.location.href = `mailto:${ownerEmail}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
            }
        } finally {
            setSendingEmail(false);
        }
    };

    const filteredPatients = patientsList.filter(p =>
        !debouncedSearchTerm || (p.owner_name && p.owner_name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()))
    );

    // Resumen de facturación (independiente del PDF de receta)
    const billableProducts = medications
        .filter(m => m.inventory_id && m.sold_in_clinic)
        .map(m => {
            const item = inventoryItems.find(i => i.id === m.inventory_id);
            if (!item) return null;
            const qty = Number(m.quantity || 1);
            const saleUnit = item.unit === 'Caja' ? (m.sale_unit || 'box') : 'unit';
            const unitsPerBox = Number(item.units_per_box || 1);
            // Calcular precio por unidad usando la fórmula: precio_caja / unidades_por_caja
            const unitPrice = saleUnit === 'unit' && item.unit === 'Caja'
                ? (() => {
                    const priceValue = Number(item.price || 0);
                    const unitsPerBoxValue = Math.max(unitsPerBox, 1);
                    // Si unit_price está configurado y es > 0, usarlo; si no, calcular con fórmula
                    const configuredUnitPrice = item.unit_price && Number(item.unit_price) > 0
                        ? Number(item.unit_price)
                        : null;
                    return configuredUnitPrice || (priceValue / unitsPerBoxValue);
                })()
                : getUnitPrice(item);
            return { kind: 'product', id: item.id, name: item.name, qty, unitPrice, total: unitPrice * qty };
        })
        .filter(Boolean);

    const billableServices = servicesToBill
        .filter(s => s.service_id)
        .map(s => {
            const svc = servicesList.find(x => x.id === s.service_id);
            if (!svc) return null;
            const qty = Number(s.quantity || 1);
            const unitPrice = getUnitPrice(svc);
            return { kind: 'service', id: svc.id, name: svc.name, qty, unitPrice, total: unitPrice * qty };
        })
        .filter(Boolean);

    // Incluir items pendientes de exámenes y procedimientos del paciente seleccionado en el resumen
    // Solo incluir si hay un paciente seleccionado Y el item pertenece a ese paciente
    const billableLabTests = selectedPatientId
        ? pendingLaboratoryTests
            .filter(item => item.patient_id === selectedPatientId)
            .map(item => ({
                kind: 'laboratory_test',
                id: item.id,
                name: item.item_name,
                qty: Number(item.quantity || 1),
                unitPrice: Number(item.unit_price || 0),
                total: Number(item.total_price || 0)
            }))
        : [];

    const billableSurgeries = selectedPatientId
        ? pendingSurgicalProcedures
            .filter(item => item.patient_id === selectedPatientId)
            .map(item => ({
                kind: 'surgical_procedure',
                id: item.id,
                name: item.item_name,
                qty: Number(item.quantity || 1),
                unitPrice: Number(item.unit_price || 0),
                total: Number(item.total_price || 0)
            }))
        : [];

    // Memoizar cálculos de facturación para evitar recálculos innecesarios
    const billSubtotal = useMemo(() => 
        [...billableProducts, ...billableServices, ...billableLabTests, ...billableSurgeries].reduce((sum, r) => sum + (Number(r.total) || 0), 0),
        [billableProducts, billableServices, billableLabTests, billableSurgeries]
    );
    
    const billTax = useMemo(() => billSubtotal * TAX_RATE, [billSubtotal]);
    
    const billTotal = useMemo(() => billSubtotal + billTax, [billSubtotal, billTax]);

    return (
        <div className="prescriptions-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Facturación</h1>
                    <p>Gestión de facturación de medicamentos, servicios, exámenes y procedimientos.</p>
                </div>
            </header>

            <div className="prescription-layout foxy-glass" style={{ marginTop: '1rem' }}>
                {/* Panel Izquierdo: Formularios */}
                <div className="form-panel">
                    {/* 1. Datos del Paciente */}
                    <div className="patient-info-group" style={{ marginBottom: '2rem' }}>
                        <h3 style={{ marginBottom: '1rem' }}><i className="fi fi-ts-circle-user"></i> Datos del Paciente</h3>



                        <div className="input-row">
                            <div className="input-group">
                                <label>Paciente Seleccionado</label>
                                <FoxySelect
                                    value={patientName}
                                    onChange={handlePatientSelect}
                                    options={[
                                        { value: '', label: '-- Seleccione o use la búsqueda --' },
                                        ...((filteredPatients.length > 0 ? filteredPatients : patientsList).map(p => ({
                                            value: p.name,
                                            label: `${p.name} (${p.species})`,
                                            sublabel: p.owner_name ? `Dueño: ${p.owner_name}` : undefined
                                        })))
                                    ]}
                                />
                            </div>
                            <div className="input-group">
                                <label>Nombre del Propietario (PDF)</label>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <div style={{ flex: 1 }}>
                                        <FoxyCombobox
                                            value={ownerName}
                                            onChange={(val) => handleOwnerNameChange(val)}
                                            options={uniqueOwners.map((o) => ({ value: o, label: o }))}
                                            placeholder="Seleccione o escriba dueño..."
                                            allowCustom
                                        />
                                    </div>
                                    <button
                                        className="btn-search-owner"
                                        onClick={performSearch}
                                        title="Buscar y Auto-seleccionar Mascota"
                                        style={{ height: '42px', padding: '0 15px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#2c6e91" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="11" cy="11" r="8"></circle>
                                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 1.1 Datos del Veterinari@ responsable (ligado a Staff; validación de receta en PDF) */}
                    <div className="vet-info-group" style={{ marginBottom: '2rem', padding: '1rem', background: 'rgba(255,255,255,0.04)', borderRadius: '10px' }}>
                        <h3 style={{ marginBottom: '1rem' }}><i className="fi fi-ts-user-md"></i> Datos del Veterinari@ responsable</h3>
                        <p style={{ fontSize: '0.9rem', opacity: 0.85, marginBottom: '1rem' }}>Se incluirán en el PDF cuando la receta tenga medicamentos no vendidos en clínica (validación legal). Nombre, cédula y registro se toman del módulo Staff.</p>
                        <div className="input-group" style={{ marginBottom: '1rem' }}>
                            <label>Veterinari@ responsable</label>
                            <FoxySelect
                                value={vetData.staffId}
                                onChange={(val) => setVetData(prev => {
                                    const next = { ...prev, staffId: val || '' };
                                    if (tenantId) {
                                        try {
                                            localStorage.setItem(`${VET_DATA_KEY}_${tenantId}`, JSON.stringify(next));
                                        } catch (e) {}
                                    }
                                    return next;
                                })}
                                options={[
                                    { value: '', label: '-- Seleccione veterinari@ --' },
                                    ...vetStaffList.map(s => ({
                                        value: s.id,
                                        label: s.name,
                                        sublabel: [s.specialty, s.role].filter(Boolean).join(' · ') || undefined,
                                    })),
                                ]}
                            />
                        </div>
                        <div>
                            <label>Firma digital</label>
                            <div className="signature-pad-wrapper" style={{ marginTop: '0.5rem', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', background: '#fff', maxWidth: 320 }}>
                                <SignatureCanvas
                                    ref={vetSigCanvas}
                                    penColor="black"
                                    canvasProps={{ width: 300, height: 120, className: 'sigCanvas' }}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                                <button type="button" className="btn-action-small" onClick={handleSaveVetSignature}>Guardar firma</button>
                                <button type="button" className="btn-action-small" onClick={clearVetSignature}>Borrar firma</button>
                            </div>
                        </div>
                    </div>

                {/* 2. Medicamentos */}
                <div className="medications-group" style={{ marginBottom: '2rem' }}>
                    <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                                <circle cx="8.5" cy="8.5" r="1.5"></circle>
                                <circle cx="15.5" cy="8.5" r="1.5"></circle>
                                <circle cx="8.5" cy="15.5" r="1.5"></circle>
                                <circle cx="15.5" cy="15.5" r="1.5"></circle>
                            </svg>
                            Medicamentos
                        </h3>
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                    <button
                                        className="btn-reset-form"
                                        onClick={resetForm}
                                        title="Eliminar Receta / Limpiar Todo"
                                style={{ padding: '8px', margin: 0, justifyContent: 'center', display: 'flex', alignItems: 'center', background: 'transparent', border: 'none' }}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6"></polyline>
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                            <line x1="10" y1="11" x2="10" y2="17"></line>
                                            <line x1="14" y1="11" x2="14" y2="17"></line>
                                        </svg>
                                    </button>
                            <button 
                                onClick={addMedication}
                                title="Agregar Medicamento"
                                style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="var(--primary-color)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="5" x2="12" y2="19"></line>
                                    <line x1="5" y1="12" x2="19" y2="12"></line>
                                </svg>
                                    </button>
                                </div>
                            </div>
                    
                    {/* Items pendientes de medicamentos */}
                    {pendingMedications.length > 0 && (
                        <div className="pending-items-list" style={{ marginBottom: '1rem', padding: '0.75rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '8px' }}>
                            <h4 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.9rem', opacity: 0.8 }}>Items Pendientes de Facturación:</h4>
                            {pendingMedications.map((item) => (
                                <div key={item.id} className="pending-item" style={{ 
                                    padding: '0.75rem', 
                                    marginBottom: '0.5rem', 
                                    background: 'rgba(255, 255, 255, 0.1)', 
                                    borderRadius: '8px',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}>
                                    <div>
                                        <strong>{item.item_name}</strong>
                                        {item.item_description && <div style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '0.25rem' }}>{item.item_description}</div>}
                                        <div style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                            Paciente: {getPatientDisplayFromId(item.patient_id)}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>
                                            ${parseFloat(item.total_price || 0).toFixed(2)}
                                        </div>
                                        <button 
                                            className="btn-action-small" 
                                            onClick={() => {
                                                const patient = patientsList.find(p => p.id === item.patient_id);
                                                if (patient) {
                                                    setPatientName(patient.name);
                                                    setSelectedPatientId(patient.id);
                                                    // Agregar a medicamentos para facturar
                                                    const inventoryItem = inventoryItems.find(i => i.name === item.item_name.split(':')[1]?.trim() || i.id === item.source_id);
                                                    if (inventoryItem) {
                                                        setMedications([{
                                                            name: inventoryItem.name,
                                                            dosage: '',
                                                            frequency: '',
                                                            duration: '',
                                                            inventory_id: inventoryItem.id,
                                                            sold_in_clinic: true,
                                                            quantity: item.quantity,
                                                            sale_unit: 'unit'
                                                        }]);
                                                    }
                                                }
                                            }}
                                            style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}
                                        >
                                            Agregar a Factura
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                            <div className="meds-list">
                                {medications.map((med, index) => {
                                    const selectedInventoryItem = med.inventory_id 
                                        ? inventoryItems.find(item => item.id === med.inventory_id)
                                        : null;
                                    const availableStock = selectedInventoryItem ? selectedInventoryItem.stock : null;

                                    return (
                                        <div key={index} className="med-row">
                                            <div className="med-inputs">
                                                <div className="med-name-section">
                                                    <FoxyCombobox
                                                        value={med.inventory_id || ''}
                                                        onChange={(val) => updateMedication(index, 'inventory_id', val || null)}
                                                        allowCustom={false}
                                                        options={[
                                                            { value: '', label: 'Seleccionar del inventario', sublabel: 'o escribir manualmente' },
                                                            ...inventoryItems.map(item => ({
                                                                value: item.id,
                                                                label: item.name,
                                                                sublabel: `Stock: ${item.stock ?? '—'} ${item.unit || ''} · $${Number(item.price || 0).toFixed(2)}`.trim()
                                                            }))
                                                        ]}
                                                        placeholder="Buscar en inventario..."
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="O escribir nombre del medicamento manualmente"
                                                        className="med-name"
                                                        value={med.name}
                                                        onChange={(e) => updateMedication(index, 'name', e.target.value)}
                                                        disabled={!!med.inventory_id}
                                                    />
                                                    {selectedInventoryItem && (
                                                        <div className="stock-info">
                                                            <div className="inline-badges">
                                                                <span className={`stock-badge ${availableStock <= (selectedInventoryItem.min_stock || 10) ? 'low' : ''}`}>
                                                                    <i className="fi fi-ts-boxes"></i> Stock: {availableStock} {selectedInventoryItem.unit}
                                                                </span>
                                                                {selectedInventoryItem.unit === 'Caja' && (
                                                                    <span className="price-badge">
                                                                        Sueltas: {Number(selectedInventoryItem.loose_units || 0)} unid.
                                                                    </span>
                                                                )}
                                                                <span className="price-badge">
                                                                    <i className="fi fi-ts-dollar"></i>{' '}
                                                                    {(() => {
                                                                        // CRÍTICO: Determinar qué precio mostrar según sale_unit
                                                                        const isBoxItem = selectedInventoryItem.unit === 'Caja';
                                                                        // IMPORTANTE: Verificar sale_unit con fallback a 'box' si no está definido
                                                                        const currentSaleUnit = med.sale_unit || 'box';
                                                                        const isUnitSale = currentSaleUnit === 'unit';
                                                                        
                                                                        logger.debug('🔍 Renderizando precio:', {
                                                                            producto: selectedInventoryItem.name,
                                                                            isBoxItem,
                                                                            isUnitSale,
                                                                            sale_unit: med.sale_unit,
                                                                            currentSaleUnit,
                                                                            'med_completo': med,
                                                                            precio_caja: selectedInventoryItem.price,
                                                                            unidades_por_caja: selectedInventoryItem.units_per_box,
                                                                            unit_price_configurado: selectedInventoryItem.unit_price,
                                                                            'tiene_sale_unit': 'sale_unit' in med
                                                                        });
                                                                        
                                                                        if (isBoxItem && isUnitSale) {
                                                                            // VENTA POR UNIDAD: usar unit_price si está configurado, si no calcular con fórmula
                                                                            const priceValue = Number(selectedInventoryItem.price || 0);
                                                                            const unitsPerBox = Math.max(Number(selectedInventoryItem.units_per_box || 1), 1);
                                                                            const configuredUnitPrice = selectedInventoryItem.unit_price !== null && 
                                                                                                       selectedInventoryItem.unit_price !== undefined && 
                                                                                                       selectedInventoryItem.unit_price !== '' 
                                                                                ? Number(selectedInventoryItem.unit_price) 
                                                                                : null;
                                                                            
                                                                            // Si unit_price está configurado y es válido, usarlo; si no, calcular con fórmula
                                                                            const unitPrice = (configuredUnitPrice !== null && 
                                                                                             Number.isFinite(configuredUnitPrice) && 
                                                                                             configuredUnitPrice > 0)
                                                                                ? configuredUnitPrice
                                                                                : (unitsPerBox > 1 ? (priceValue / unitsPerBox) : priceValue);
                                                                            
                                                                            logger.debug('✅ Calculando precio por unidad:', {
                                                                                producto: selectedInventoryItem.name,
                                                                                precioCaja: priceValue,
                                                                                unidadesPorCaja: unitsPerBox,
                                                                                unit_price_configurado: configuredUnitPrice,
                                                                                usando_unit_price_configurado: configuredUnitPrice !== null && configuredUnitPrice > 0,
                                                                                formula: configuredUnitPrice > 0 ? 'usando unit_price' : `${priceValue} / ${unitsPerBox}`,
                                                                                precioUnitario: unitPrice,
                                                                                'VERIFICACION': {
                                                                                    'priceValue_es_30': priceValue === 30,
                                                                                    'unitsPerBox_es_15': unitsPerBox === 15,
                                                                                    'calculado_deberia_ser_2': (priceValue / unitsPerBox) === 2,
                                                                                    'unitPrice_actual': unitPrice
                                                                                }
                                                                            });
                                                                            
                                                                            // VERIFICACIÓN CRÍTICA: Si el precio unitario es igual al precio de la caja, hay un problema
                                                                            if (unitPrice === priceValue && unitsPerBox > 1) {
                                                                                logger.error('❌ ERROR: El precio unitario es igual al precio de la caja!', {
                                                                                    unitPrice,
                                                                                    priceValue,
                                                                                    unitsPerBox,
                                                                                    'deberia_ser': priceValue / unitsPerBox
                                                                                });
                                                                            }
                                                                            
                                                                            return `$${unitPrice.toFixed(2)} / unid.`;
                                                                        } else if (isBoxItem && !isUnitSale) {
                                                                            // VENTA POR CAJA: usar precio de caja
                                                                            const boxPrice = Number(selectedInventoryItem.price || 0);
                                                                            logger.debug('✅ Mostrando precio por caja:', {
                                                                                producto: selectedInventoryItem.name,
                                                                                precioCaja: boxPrice
                                                                            });
                                                                            return `$${boxPrice.toFixed(2)} / caja`;
                                                                        } else {
                                                                            // Producto normal (no caja)
                                                                            const normalPrice = getUnitPrice(selectedInventoryItem);
                                                                            return `$${normalPrice.toFixed(2)}`;
                                                                        }
                                                                    })()}
                                                                </span>
                                                                {med.sold_in_clinic && (
                                                                    <span className="line-total-badge">
                                                                        Total: ${(
                                                                            (() => {
                                                                                // Calcular precio unitario correcto
                                                                                if (selectedInventoryItem.unit === 'Caja' && (med.sale_unit === 'unit')) {
                                                                                    // CRÍTICO: Venta por unidad - usar unit_price si está configurado, si no calcular con fórmula
                                                                                    const priceValue = Number(selectedInventoryItem.price || 0);
                                                                                    const unitsPerBox = Math.max(Number(selectedInventoryItem.units_per_box || 1), 1);
                                                                                    const configuredUnitPrice = selectedInventoryItem.unit_price !== null && 
                                                                                                               selectedInventoryItem.unit_price !== undefined && 
                                                                                                               selectedInventoryItem.unit_price !== '' 
                                                                                        ? Number(selectedInventoryItem.unit_price) 
                                                                                        : null;
                                                                                    
                                                                                    // Si unit_price está configurado y es válido, usarlo; si no, calcular con fórmula
                                                                                    const unitPrice = (configuredUnitPrice !== null && 
                                                                                                     Number.isFinite(configuredUnitPrice) && 
                                                                                                     configuredUnitPrice > 0)
                                                                                        ? configuredUnitPrice
                                                                                        : (unitsPerBox > 1 ? (priceValue / unitsPerBox) : priceValue);
                                                                                    
                                                                                    logger.debug('💰 Prescripciones - Calculando total (venta por unidad):', {
                                                                                        producto: selectedInventoryItem.name,
                                                                                        precioCaja: priceValue,
                                                                                        unidadesPorCaja: unitsPerBox,
                                                                                        unit_price_configurado: configuredUnitPrice,
                                                                                        usando_unit_price_configurado: configuredUnitPrice !== null && configuredUnitPrice > 0,
                                                                                        precioUnitario: unitPrice,
                                                                                        cantidad: med.quantity,
                                                                                        total: unitPrice * Number(med.quantity || 1)
                                                                                    });
                                                                                    
                                                                                    return unitPrice;
                                                                                } else {
                                                                                    return getUnitPrice(selectedInventoryItem);
                                                                                }
                                                                            })() * Number(med.quantity || 1)
                                                                        ).toFixed(2)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="med-details">
                                                    <input
                                                        type="text"
                                                        placeholder="Dosis"
                                                        value={med.dosage}
                                                        onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="Frecuencia"
                                                        value={med.frequency}
                                                        onChange={(e) => updateMedication(index, 'frequency', e.target.value)}
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="Duración"
                                                        value={med.duration}
                                                        onChange={(e) => updateMedication(index, 'duration', e.target.value)}
                                                    />
                                                </div>
                                                {med.inventory_id && (
                                                    <div className="med-sale-section">
                                                        <div className="sale-unit-row">
                                                            {selectedInventoryItem?.unit === 'Caja' && (
                                                                <div className="sale-unit-toggle">
                                                                    <FoxySelect
                                                                        value={med.sale_unit || 'box'}
                                                                        onChange={(val) => {
                                                                            logger.debug('🎯 FoxySelect onChange llamado:', {
                                                                                valor: val,
                                                                                index,
                                                                                producto: selectedInventoryItem?.name,
                                                                                sale_unit_actual: med.sale_unit,
                                                                                'med_completo': med
                                                                            });
                                                                            updateMedication(index, 'sale_unit', val);
                                                                        }}
                                                                        options={[
                                                                            { value: 'box', label: 'Caja' },
                                                                            { value: 'unit', label: 'Unidad' }
                                                                        ]}
                                                                    />
                                                                </div>
                                                            )}
                                                            <label className="sold-in-clinic-label">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={med.sold_in_clinic}
                                                                    onChange={(e) => {
                                                                        const newMeds = [...medications];
                                                                        newMeds[index].sold_in_clinic = e.target.checked;
                                                                        setMedications(newMeds);
                                                                    }}
                                                                />
                                                                <span>Vendido en la clínica</span>
                                                            </label>
                                                        </div>
                                                        {med.sold_in_clinic && (
                                                            <div className="custom-number-input">
                                                                <input
                                                                    type="text"
                                                                    min="1"
                                                                    max={(() => {
                                                                        if (!selectedInventoryItem) return undefined;
                                                                        const unit = selectedInventoryItem.unit;
                                                                        const stock = Number(selectedInventoryItem.stock);
                                                                        if (!Number.isFinite(stock)) return undefined;
                                                                        if (unit !== 'Caja') return stock;
                                                                        const saleUnit = med.sale_unit || 'box';
                                                                        if (saleUnit === 'box') return stock;
                                                                        const unitsPerBox = Number(selectedInventoryItem.units_per_box || 1);
                                                                        const loose = Number(selectedInventoryItem.loose_units || 0);
                                                                        const totalUnits = (stock * Math.max(unitsPerBox, 1)) + Math.max(loose, 0);
                                                                        return Number.isFinite(totalUnits) ? totalUnits : undefined;
                                                                    })()}
                                                                    placeholder={selectedInventoryItem?.unit === 'Caja'
                                                                        ? (med.sale_unit === 'unit' ? 'Cantidad (unid.)' : 'Cantidad (cajas)')
                                                                        : 'Cantidad'
                                                                    }
                                                                    value={med.quantity || 1}
                                                                    onChange={(e) => {
                                                                        const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? med.quantity : e.target.value);
                                                                        const qty = parseInt(val) || 1;
                                                                        const newMeds = [...medications];
                                                                        newMeds[index].quantity = qty;
                                                                        setMedications(newMeds);
                                                                        // No descontar aquí, el descuento se hace al finalizar la factura.
                                                                    }}
                                                                    className="number-input-field med-quantity"
                                                                />
                                                                <div className="number-input-buttons">
                                                                    <button
                                                                        type="button"
                                                                        className="number-btn number-btn-up"
                                                                        onClick={() => {
                                                                            const max = (() => {
                                                                                if (!selectedInventoryItem) return undefined;
                                                                                const unit = selectedInventoryItem.unit;
                                                                                const stock = Number(selectedInventoryItem.stock);
                                                                                if (!Number.isFinite(stock)) return undefined;
                                                                                if (unit !== 'Caja') return stock;
                                                                                const saleUnit = med.sale_unit || 'box';
                                                                                if (saleUnit === 'box') return stock;
                                                                                const unitsPerBox = Number(selectedInventoryItem.units_per_box || 1);
                                                                                const loose = Number(selectedInventoryItem.loose_units || 0);
                                                                                const totalUnits = (stock * Math.max(unitsPerBox, 1)) + Math.max(loose, 0);
                                                                                return Number.isFinite(totalUnits) ? totalUnits : undefined;
                                                                            })();
                                                                            const currentQty = Number(med.quantity) || 1;
                                                                            const newQty = max ? Math.min(max, currentQty + 1) : currentQty + 1;
                                                                            const newMeds = [...medications];
                                                                            newMeds[index].quantity = newQty;
                                                                            setMedications(newMeds);
                                                                        }}
                                                                        disabled={(() => {
                                                                            if (!selectedInventoryItem) return false;
                                                                            const max = (() => {
                                                                                const unit = selectedInventoryItem.unit;
                                                                                const stock = Number(selectedInventoryItem.stock);
                                                                                if (!Number.isFinite(stock)) return undefined;
                                                                                if (unit !== 'Caja') return stock;
                                                                                const saleUnit = med.sale_unit || 'box';
                                                                                if (saleUnit === 'box') return stock;
                                                                                const unitsPerBox = Number(selectedInventoryItem.units_per_box || 1);
                                                                                const loose = Number(selectedInventoryItem.loose_units || 0);
                                                                                const totalUnits = (stock * Math.max(unitsPerBox, 1)) + Math.max(loose, 0);
                                                                                return Number.isFinite(totalUnits) ? totalUnits : undefined;
                                                                            })();
                                                                            return max ? Number(med.quantity) >= max : false;
                                                                        })()}
                                                                        title="Aumentar"
                                                                    >
                                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                            <polyline points="18 15 12 9 6 15"></polyline>
                                                                        </svg>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="number-btn number-btn-down"
                                                                        onClick={() => {
                                                                            const currentQty = Number(med.quantity) || 1;
                                                                            const newQty = Math.max(1, currentQty - 1);
                                                                            const newMeds = [...medications];
                                                                            newMeds[index].quantity = newQty;
                                                                            setMedications(newMeds);
                                                                        }}
                                                                        disabled={Number(med.quantity) <= 1}
                                                                        title="Disminuir"
                                                                    >
                                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                            <polyline points="6 9 12 15 18 9"></polyline>
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            <button className="btn-remove-med" onClick={() => removeMedication(index)} title="Eliminar medicamento" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="3 6 5 6 21 6"></polyline>
                                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                    <line x1="10" y1="11" x2="10" y2="17"></line>
                                                    <line x1="14" y1="11" x2="14" y2="17"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                            </div>

                {/* 3. Servicios */}
                <div className="services-group" style={{ marginBottom: '2rem' }}>
                    <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M6 4h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"></path>
                                <path d="M9 12h6"></path>
                                <path d="M9 16h6"></path>
                                <path d="M9 8h6"></path>
                            </svg>
                            Servicios
                        </h3>
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <button
                                className="btn-reset-form"
                                onClick={() => setServicesToBill([{ service_id: '', quantity: 1 }])}
                                title="Eliminar Todos los Servicios"
                                style={{ padding: '8px', margin: 0, justifyContent: 'center', display: 'flex', alignItems: 'center', background: 'transparent', border: 'none' }}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="3 6 5 6 21 6"></polyline>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    <line x1="10" y1="11" x2="10" y2="17"></line>
                                    <line x1="14" y1="11" x2="14" y2="17"></line>
                                </svg>
                            </button>
                            <button 
                                onClick={addServiceRow}
                                title="Agregar Servicio"
                                style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="var(--primary-color)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="5" x2="12" y2="19"></line>
                                    <line x1="5" y1="12" x2="19" y2="12"></line>
                                </svg>
                                        </button>
                                    </div>
                                </div>
                    
                    {/* Items pendientes de servicios */}
                    {pendingServices.length > 0 && (
                        <div className="pending-items-list" style={{ marginBottom: '1rem', padding: '0.75rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '8px' }}>
                            <h4 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.9rem', opacity: 0.8 }}>Items Pendientes de Facturación:</h4>
                            {pendingServices.map((item) => (
                                <div key={item.id} className="pending-item" style={{ 
                                    padding: '0.75rem', 
                                    marginBottom: '0.5rem', 
                                    background: 'rgba(255, 255, 255, 0.1)', 
                                    borderRadius: '8px',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}>
                                    <div>
                                        <strong>{item.item_name}</strong>
                                        {item.item_description && <div style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '0.25rem' }}>{item.item_description}</div>}
                                        <div style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                            Paciente: {getPatientDisplayFromId(item.patient_id)}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>
                                            ${parseFloat(item.total_price || 0).toFixed(2)}
                                        </div>
                                        <button 
                                            className="btn-action-small" 
                                            onClick={() => {
                                                const patient = patientsList.find(p => p.id === item.patient_id);
                                                if (patient) {
                                                    setPatientName(patient.name);
                                                    setSelectedPatientId(patient.id);
                                                    // Agregar a servicios para facturar
                                                    const service = servicesList.find(s => s.name === item.item_name.split(':')[1]?.trim() || s.id === item.source_id);
                                                    if (service) {
                                                        setServicesToBill([{
                                                            service_id: service.id,
                                                            quantity: item.quantity
                                                        }]);
                                                    }
                                                }
                                            }}
                                            style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}
                                        >
                                            Agregar a Factura
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                                <div className="meds-list">
                                    {servicesToBill.map((row, index) => {
                                        const svc = row.service_id ? servicesList.find(s => s.id === row.service_id) : null;
                                        return (
                                            <div key={`svc_${index}`} className="med-row service-row">
                                                <div className="med-inputs">
                                                    <div className="med-name-section">
                                                        <FoxyCombobox
                                                            value={row.service_id || ''}
                                                            onChange={(val) => updateServiceRow(index, 'service_id', val || '')}
                                                            allowCustom={false}
                                                            options={[
                                                                { value: '', label: 'Seleccionar servicio' },
                                                                ...servicesList.map(s => ({
                                                                    value: s.id,
                                                                    label: s.name,
                                                                    sublabel: `$${Number(s.price || 0).toFixed(2)}${s.duration ? ` · ${s.duration} min` : ''}`
                                                                }))
                                                            ]}
                                                            placeholder="Buscar servicio..."
                                                        />
                                                        {svc && (
                                                            <div className="service-info">
                                                                <div className="inline-badges">
                                                                    <span className="service-badge">
                                                                        <i className="fi fi-ts-dollar"></i> ${getUnitPrice(svc).toFixed(2)}
                                                                    </span>
                                                                    <span className="line-total-badge">
                                                                        Total: ${(getUnitPrice(svc) * Number(row.quantity || 1)).toFixed(2)}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="med-details">
                                                        <div className="custom-number-input">
                                                            <input
                                                                type="text"
                                                                value={row.quantity || 1}
                                                                onChange={(e) => {
                                                                    const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? row.quantity : e.target.value);
                                                                    const qty = parseInt(val) || 1;
                                                                    updateServiceRow(index, 'quantity', qty);
                                                                }}
                                                                placeholder="Cantidad"
                                                                className="number-input-field"
                                                            />
                                                            <div className="number-input-buttons">
                                                                <button
                                                                    type="button"
                                                                    className="number-btn number-btn-up"
                                                                    onClick={() => updateServiceRow(index, 'quantity', (Number(row.quantity) || 1) + 1)}
                                                                    title="Aumentar"
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                        <polyline points="18 15 12 9 6 15"></polyline>
                                                                    </svg>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="number-btn number-btn-down"
                                                                    onClick={() => updateServiceRow(index, 'quantity', Math.max(1, (Number(row.quantity) || 1) - 1))}
                                                                    disabled={Number(row.quantity) <= 1}
                                                                    title="Disminuir"
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                        <polyline points="6 9 12 15 18 9"></polyline>
                                                                    </svg>
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <input type="text" value={svc?.category || ''} disabled placeholder="Categoría" />
                                                        <input type="text" value={svc?.duration ? `${svc.duration} min` : ''} disabled placeholder="Duración" />
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn-remove-med"
                                                    onClick={() => removeServiceRow(index)}
                                                    title="Eliminar servicio"
                                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="3 6 5 6 21 6"></polyline>
                                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                        <line x1="10" y1="11" x2="10" y2="17"></line>
                                                        <line x1="14" y1="11" x2="14" y2="17"></line>
                                                    </svg>
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                    <div className="services-hint" style={{ marginTop: '1rem', fontSize: '0.9rem', opacity: 0.8 }}>
                        Medicamentos y servicios son independientes. Para facturar medicamentos, marca "Vendido en la clínica".
                    </div>
                                </div>

                {/* 4. Exámenes Complementarios: solo si el paciente tiene exámenes pendientes de facturar */}
                {selectedPatientId && pendingLaboratoryTests.filter(item => item.patient_id === selectedPatientId).length > 0 && (
                <div className="laboratory-tests-group" style={{ marginBottom: '2rem' }}>
                    <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <path d="M12 6v6l4 2"></path>
                            </svg>
                            Exámenes Complementarios
                        </h3>
                    </div>
                    <div className="pending-items-list">
                        {pendingLaboratoryTests.filter(item => item.patient_id === selectedPatientId).map((item) => (
                            <div key={item.id} className="pending-item" style={{ 
                                padding: '0.75rem', 
                                marginBottom: '0.5rem', 
                                background: 'rgba(255, 255, 255, 0.1)', 
                                borderRadius: '8px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <div>
                                    <strong>{item.item_name}</strong>
                                    {item.item_description && <div style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '0.25rem' }}>{item.item_description}</div>}
                                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                        Paciente: {getPatientDisplayFromId(item.patient_id)}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                                    <div style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>
                                        ${parseFloat(item.total_price || 0).toFixed(2)}
                                    </div>
                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                        <button
                                            type="button"
                                            onClick={() => deletePendingInvoiceItem(item.id, 'laboratory_test')}
                                            title="Eliminar este examen"
                                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                )}

                {/* 5. Procedimientos Quirúrgicos: solo si el paciente tiene procedimientos pendientes de facturar */}
                {selectedPatientId && pendingSurgicalProcedures.filter(item => item.patient_id === selectedPatientId).length > 0 && (
                <div className="surgical-procedures-group" style={{ marginBottom: '2rem' }}>
                    <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={{ color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                            </svg>
                            Procedimientos Quirúrgicos
                        </h3>
                    </div>
                    <div className="pending-items-list">
                        {pendingSurgicalProcedures.filter(item => item.patient_id === selectedPatientId).map((item) => (
                            <div key={item.id} className="pending-item" style={{ 
                                padding: '0.75rem', 
                                marginBottom: '0.5rem', 
                                background: 'rgba(255, 255, 255, 0.1)', 
                                borderRadius: '8px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <div>
                                    <strong>{item.item_name}</strong>
                                    {item.item_description && <div style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '0.25rem' }}>{item.item_description}</div>}
                                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.25rem' }}>
                                        Paciente: {getPatientDisplayFromId(item.patient_id)}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                                    <div style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>
                                        ${parseFloat(item.total_price || 0).toFixed(2)}
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                        <button
                                            type="button"
                                            onClick={() => deletePendingInvoiceItem(item.id, 'surgical_procedure')}
                                            title="Eliminar este procedimiento"
                                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                )}

                {/* 6. Resumen de Facturación */}
                <div className="billing-summary foxy-glass" style={{ marginBottom: '2rem' }}>
                    <div className="billing-summary-title">
                        <i className="fi fi-ts-receipt"></i> Resumen de Facturación
                    </div>
                    {billSubtotal > 0 ? (
                        <>
                            <div className="billing-summary-rows">
                                <div className="sum-row">
                                    <span>Subtotal</span>
                                    <span>${billSubtotal.toFixed(2)}</span>
                                </div>
                                <div className="sum-row">
                                    <span>IVA (15%)</span>
                                    <span>${billTax.toFixed(2)}</span>
                                </div>
                                <div className="sum-row total">
                                    <span>Total</span>
                                    <span>${billTotal.toFixed(2)}</span>
                                </div>
                            </div>
                            <div className="billing-summary-hint">
                                Incluye medicamentos marcados como "Vendido en la clínica", servicios seleccionados, exámenes complementarios y procedimientos quirúrgicos pendientes del paciente seleccionado.
                            </div>
                        </>
                    ) : (
                        <div style={{ padding: '1.5rem', textAlign: 'center', opacity: 0.7 }}>
                            <p style={{ margin: 0, fontStyle: 'italic' }}>
                                {selectedPatientId 
                                    ? 'No hay items seleccionados para facturar. Agrega medicamentos, servicios, exámenes o procedimientos para ver el resumen.'
                                    : 'Selecciona un paciente y agrega items para facturar.'}
                            </p>
                        </div>
                    )}
                </div>

                    {/* 7. Notas Adicionales */}
                    <div className="notes-group" style={{ marginBottom: '2rem' }}>
                                <label>Notas Adicionales</label>
                                <textarea
                                    placeholder="Instrucciones especiales, alergias, etc."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                ></textarea>
                            </div>
                </div>

                {/* Panel Derecho: Acciones */}
                <div className="actions-panel">
                    <div className="final-actions">
                            <button
                                type="button"
                                className="btn-invoice"
                                onClick={openInvoiceFromPrescription}
                                title="Abrir facturación con medicamentos vendidos y servicios seleccionados"
                            >
                                <i className="fi fi-ts-file-invoice-dollar"></i> Facturar
                            </button>
                        <button className="btn-print" onClick={generatePDF}>
                            <i className="fi fi-ts-print"></i> Imprimir / Guardar PDF
                        </button>
                        <button
                            className="btn-primary"
                            onClick={saveToDatabase}
                            disabled={savingToDb}
                            title="Guardar esta receta/cuidado en el historial"
                            style={{ width: '100%', justifyContent: 'center' }}
                        >
                            {savingToDb ? 'Guardando...' : <><i className="fi fi-ts-disk"></i> Guardar en Historial</>}
                        </button>
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={handleSendByEmail}
                            disabled={sendingEmail}
                            title="Enviar receta o instrucciones por correo al dueño del paciente"
                            style={{ width: '100%', justifyContent: 'center' }}
                        >
                            {sendingEmail ? <><i className="fi fi-ts-spinner"></i> Enviando...</> : <><i className="fi fi-ts-envelope"></i> Enviar por Correo</>}
                        </button>
                    </div>
                </div>
            </div>

            {/* 9. Historial de Facturación */}
            <div className="foxy-glass" style={{ marginTop: '1.5rem', padding: '1.2rem' }}>
                <h3 style={{ marginTop: 0, marginBottom: '1rem' }}><i className="fi fi-ts-time-past"></i> Historial de Facturación (últimos 50)</h3>
                {history.length === 0 ? (
                    <p style={{ opacity: 0.7, marginBottom: 0 }}>Aún no hay registros de facturación.</p>
                ) : (
                    <div style={{ overflowX: 'auto', marginLeft: '-1.2rem', marginRight: '-1.2rem', paddingLeft: '1.2rem', paddingRight: '1.2rem' }}>
                        <table className="mini-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Paciente</th>
                                    <th>Tipo</th>
                                    <th>Detalles</th>
                                    <th>Total</th>
                                    <th style={{ width: 190 }}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((row) => {
                                    const isInvoice = row.record_type === 'invoice';
                                    const displayType = isInvoice ? 'Factura' : (row.display_type || (row.type === 'recipe' ? 'Receta' : 'Cuidados'));
                                    const details = isInvoice 
                                        ? `Factura #${row.invoice_number || row.id.substring(0, 8)} - ${row.invoice_items?.length || 0} items`
                                        : (row.notes || '—');
                                    const total = isInvoice ? `$${parseFloat(row.total || 0).toFixed(2)}` : '—';
                                    
                                    return (
                                        <tr key={row.id}>
                                            <td>{row.created_at ? formatDateTimeDDMMYYYY(row.created_at) : ''}</td>
                                            <td>{getPatientDisplayFromId(row.patient_id)}</td>
                                            <td>{displayType}</td>
                                            <td style={{ maxWidth: 420, opacity: 0.8 }}>{details}</td>
                                            <td style={{ fontWeight: isInvoice ? 'bold' : 'normal', color: isInvoice ? 'var(--primary-color)' : 'inherit' }}>{total}</td>
                                            <td>
                                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                                    {isInvoice ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="btn-action-main"
                                                                style={{ padding: '6px', borderRadius: 10, fontSize: '0.85rem', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '32px', minHeight: '32px' }}
                                                                onClick={() => setViewingInvoice(row)}
                                                                title="Ver factura"
                                                            >
                                                                <svg
                                                                    xmlns="http://www.w3.org/2000/svg"
                                                                    width="20"
                                                                    height="20"
                                                                    viewBox="0 0 24 24"
                                                                    fill="none"
                                                                    stroke="#2C6E91"
                                                                    strokeWidth="2"
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                >
                                                                    <path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
                                                                    <path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />
                                                                </svg>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-action-main"
                                                                style={{ padding: '6px', borderRadius: 10, fontSize: '0.85rem', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '32px', minHeight: '32px' }}
                                                                onClick={() => {
                                                                // Generar PDF de factura
                                                                const doc = new jsPDF();
                                                                doc.setFillColor(44, 110, 145);
                                                                doc.rect(0, 0, 210, 40, 'F');
                                                                doc.setTextColor(255, 255, 255);
                                                                doc.setFontSize(24);
                                                                doc.text("Foxy VMS", 20, 25);
                                                                doc.setFontSize(12);
                                                                doc.text("Centro Veterinario Integral", 140, 20);
                                                                
                                                                doc.setTextColor(0, 0, 0);
                                                                doc.setFontSize(12);
                                                                doc.text(`Factura #${row.invoice_number || row.id.substring(0, 8)}`, 20, 50);
                                                                doc.text(`Fecha: ${formatDateDDMMYYYY(row.created_at)}`, 20, 60);
                                                                doc.text(`Paciente: ${getPatientDisplayFromId(row.patient_id)}`, 20, 70);
                                                                
                                                                let yPos = 85;
                                                                doc.setFontSize(10);
                                                                (row.invoice_items || []).forEach(item => {
                                                                    doc.text(`${item.item_name} - Cant: ${item.quantity} - $${parseFloat(item.line_total || 0).toFixed(2)}`, 20, yPos);
                                                                    yPos += 7;
                                                                });
                                                                
                                                                yPos += 5;
                                                                doc.setFontSize(12);
                                                                doc.text(`Subtotal: $${parseFloat(row.subtotal || 0).toFixed(2)}`, 150, yPos);
                                                                yPos += 8;
                                                                doc.text(`IVA (15%): $${parseFloat(row.tax || 0).toFixed(2)}`, 150, yPos);
                                                                yPos += 8;
                                                                doc.setFont(undefined, 'bold');
                                                                doc.text(`TOTAL: $${parseFloat(row.total || 0).toFixed(2)}`, 150, yPos);
                                                                
                                                                doc.save(`Factura_${row.invoice_number || row.id.substring(0, 8)}.pdf`);
                                                            }}
                                                            title="Descargar PDF de la factura"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                                                                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                                                <rect x="6" y="14" width="12" height="8"></rect>
                                                            </svg>
                                                        </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="btn-action-main"
                                                            style={{ padding: '6px', borderRadius: 10, fontSize: '0.85rem', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '32px', minHeight: '32px' }}
                                                            onClick={() => {
                                                                const patientDisplay = getPatientDisplayFromId(row.patient_id);
                                                                generatePrescriptionPDF({
                                                                    type: row.type || 'recipe',
                                                                    patientDisplay,
                                                                    ownerDisplay: row.owner_name || '',
                                                                    medicationsList: (row.type || 'recipe') === 'recipe' ? (row.medications || []) : null,
                                                                    careText: (row.type || 'recipe') === 'care' ? (row.care_instructions || '') : null,
                                                                    notesText: row.notes || '',
                                                                    signatureDataUrl: row.signature_data || null,
                                                                    createdAt: row.created_at || null,
                                                                    fileName: (row.type || 'recipe') === 'recipe'
                                                                        ? `Receta_${patientDisplay.replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`
                                                                        : `Cuidados_${patientDisplay.replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`
                                                                });
                                                            }}
                                                            title="Reimprimir / Guardar PDF de este historial"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                                                                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                                                <rect x="6" y="14" width="12" height="8"></rect>
                                                            </svg>
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="btn-action-main"
                                                        style={{ padding: '6px', borderRadius: 10, fontSize: '0.85rem', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '32px', minHeight: '32px' }}
                                                        onClick={() => deleteHistoryItem(row)}
                                                        title="Eliminar este registro"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <CreateInvoiceModal
                isOpen={isInvoiceOpen}
                onClose={() => setIsInvoiceOpen(false)}
                onSuccess={() => {
                    // Evitar doble facturación: limpiar marcas de venta y servicios seleccionados
                    setMedications((prev) => prev.map((m) => ({ ...m, sold_in_clinic: false, quantity: 1 })));
                    setServicesToBill([{ service_id: '', quantity: 1 }]);
                    setInvoicePrefill(null);
                }}
                prefill={invoicePrefill}
            />

            {/* Modal para ver detalles de factura */}
            {viewingInvoice && (
                <div className="modal-overlay" onClick={() => setViewingInvoice(null)}>
                    <div className="modal-content foxy-glass" style={{ maxWidth: '700px', width: '90%', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '2px solid rgba(44, 110, 145, 0.2)' }}>
                            <h2 style={{ margin: 0, color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <i className="fi fi-ts-receipt"></i>
                                Factura #{viewingInvoice.invoice_number || viewingInvoice.id.substring(0, 8)}
                            </h2>
                            <button className="close-btn" onClick={() => setViewingInvoice(null)} style={{ fontSize: '28px', background: 'none', border: 'none', cursor: 'pointer', color: '#666' }}>&times;</button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            {/* Información básica */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <strong style={{ color: 'var(--primary-color)', fontSize: '0.9rem' }}>Fecha:</strong>
                                    <p style={{ margin: '0.25rem 0 0 0', opacity: 0.8 }}>
                                        {viewingInvoice.created_at ? formatDateTimeDDMMYYYY(viewingInvoice.created_at) : '—'}
                                    </p>
                                </div>
                                <div>
                                    <strong style={{ color: 'var(--primary-color)', fontSize: '0.9rem' }}>Paciente:</strong>
                                    <p style={{ margin: '0.25rem 0 0 0', opacity: 0.8 }}>{getPatientDisplayFromId(viewingInvoice.patient_id)}</p>
                                </div>
                                <div>
                                    <strong style={{ color: 'var(--primary-color)', fontSize: '0.9rem' }}>Método de Pago:</strong>
                                    <p style={{ margin: '0.25rem 0 0 0', opacity: 0.8 }}>{viewingInvoice.payment_method || 'Efectivo'}</p>
                                </div>
                                {viewingInvoice.notes && (
                                    <div>
                                        <strong style={{ color: 'var(--primary-color)', fontSize: '0.9rem' }}>Notas:</strong>
                                        <p style={{ margin: '0.25rem 0 0 0', opacity: 0.8 }}>{viewingInvoice.notes}</p>
                                    </div>
                                )}
                            </div>

                            {/* Items de la factura */}
                            {viewingInvoice.invoice_items && viewingInvoice.invoice_items.length > 0 && (
                                <div>
                                    <h3 style={{ color: 'var(--primary-color)', marginBottom: '1rem', fontSize: '1.1rem' }}>Items Facturados</h3>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1rem' }}>
                                        <thead>
                                            <tr style={{ borderBottom: '2px solid rgba(44, 110, 145, 0.2)' }}>
                                                <th style={{ textAlign: 'left', padding: '0.75rem', fontSize: '0.85rem', textTransform: 'uppercase', opacity: 0.7 }}>Item</th>
                                                <th style={{ textAlign: 'center', padding: '0.75rem', fontSize: '0.85rem', textTransform: 'uppercase', opacity: 0.7 }}>Cantidad</th>
                                                <th style={{ textAlign: 'right', padding: '0.75rem', fontSize: '0.85rem', textTransform: 'uppercase', opacity: 0.7 }}>Precio Unit.</th>
                                                <th style={{ textAlign: 'right', padding: '0.75rem', fontSize: '0.85rem', textTransform: 'uppercase', opacity: 0.7 }}>Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {viewingInvoice.invoice_items.map((item, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid rgba(0, 0, 0, 0.05)' }}>
                                                    <td style={{ padding: '0.75rem', opacity: 0.9 }}>{item.item_name}</td>
                                                    <td style={{ padding: '0.75rem', textAlign: 'center', opacity: 0.9 }}>{item.quantity || 1}</td>
                                                    <td style={{ padding: '0.75rem', textAlign: 'right', opacity: 0.9 }}>${parseFloat(item.unit_price || 0).toFixed(2)}</td>
                                                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600', color: 'var(--primary-color)' }}>${parseFloat(item.line_total || 0).toFixed(2)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Resumen de totales */}
                            <div style={{ background: 'rgba(44, 110, 145, 0.05)', padding: '1.5rem', borderRadius: '12px', border: '1px solid rgba(44, 110, 145, 0.1)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ opacity: 0.8 }}>Subtotal:</span>
                                    <strong>${parseFloat(viewingInvoice.subtotal || 0).toFixed(2)}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ opacity: 0.8 }}>IVA (15%):</span>
                                    <strong>${parseFloat(viewingInvoice.tax || 0).toFixed(2)}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.75rem', borderTop: '2px solid rgba(44, 110, 145, 0.2)', fontSize: '1.2rem' }}>
                                    <strong style={{ color: 'var(--primary-color)' }}>Total:</strong>
                                    <strong style={{ color: 'var(--primary-color)', fontSize: '1.4rem' }}>${parseFloat(viewingInvoice.total || 0).toFixed(2)}</strong>
                                </div>
                            </div>
                        </div>

                        <div className="modal-footer" style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(0, 0, 0, 0.1)' }}>
                            <button 
                                className="btn-secondary" 
                                onClick={() => {
                                    // Generar PDF de factura
                                    const doc = new jsPDF();
                                    doc.setFillColor(44, 110, 145);
                                    doc.rect(0, 0, 210, 40, 'F');
                                    doc.setTextColor(255, 255, 255);
                                    doc.setFontSize(24);
                                    doc.text("Foxy VMS", 20, 25);
                                    doc.setFontSize(12);
                                    doc.text("Centro Veterinario Integral", 140, 20);
                                    
                                    doc.setTextColor(0, 0, 0);
                                    doc.setFontSize(12);
                                    doc.text(`Factura #${viewingInvoice.invoice_number || viewingInvoice.id.substring(0, 8)}`, 20, 50);
                                    doc.text(`Fecha: ${formatDateDDMMYYYY(viewingInvoice.created_at)}`, 20, 60);
                                    doc.text(`Paciente: ${getPatientDisplayFromId(viewingInvoice.patient_id)}`, 20, 70);
                                    
                                    let yPos = 85;
                                    doc.setFontSize(10);
                                    (viewingInvoice.invoice_items || []).forEach(item => {
                                        doc.text(`${item.item_name} - Cant: ${item.quantity} - $${parseFloat(item.line_total || 0).toFixed(2)}`, 20, yPos);
                                        yPos += 7;
                                    });
                                    
                                    yPos += 5;
                                    doc.setFontSize(12);
                                    doc.text(`Subtotal: $${parseFloat(viewingInvoice.subtotal || 0).toFixed(2)}`, 150, yPos);
                                    yPos += 8;
                                    doc.text(`IVA (15%): $${parseFloat(viewingInvoice.tax || 0).toFixed(2)}`, 150, yPos);
                                    yPos += 8;
                                    doc.setFont(undefined, 'bold');
                                    doc.text(`TOTAL: $${parseFloat(viewingInvoice.total || 0).toFixed(2)}`, 150, yPos);
                                    
                                    doc.save(`Factura_${viewingInvoice.invoice_number || viewingInvoice.id.substring(0, 8)}.pdf`);
                                }}
                            >
                                <i className="fi fi-ts-download"></i> Descargar PDF
                            </button>
                            <button className="btn-primary" onClick={() => setViewingInvoice(null)}>
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Prescriptions;
