/**
 * Exportación del expediente a PDF y DOCX.
 * Layout según plantilla: header #2C6E91, logo Foxy VMS (Cursor rule: FoxyLogo.png),
 * InfoSection (Fecha, Mascota | Propietario, Correo). Expediente médico: no se omite ningún dato.
 * SOAP: cada evaluación con fecha, orden más reciente a más antigua.
 */
import { jsPDF } from 'jspdf';
import {
    Document,
    Packer,
    Paragraph,
    TextRun,
    PageBreak,
    HeadingLevel,
    AlignmentType
} from 'docx';

const COLOR_HEADER = '#2C6E91';
const MARGIN = 18;
const PAGE_WIDTH_MM = 215.9;
const PAGE_HEIGHT_MM = 279.4;
const FONT_SIZE_NORMAL = 10;
const FONT_SIZE_TITLE = 14;
const FONT_SIZE_SUBTITLE = 11;
const LINE_HEIGHT = 5.5;
const MAX_WIDTH = PAGE_WIDTH_MM - MARGIN * 2;

/** Logo Foxy VMS (Cursor rule logorule): public/FoxyLogo.png dentro de foxy-app Admin → URL /FoxyLogo.png */
const LOGO_FOXY_VMS_DEFAULT = '/FoxyLogo.png';

function formatDateShort(d) {
    if (!d) return '—';
    const dt = typeof d === 'string' ? new Date(d) : d;
    return isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateLong(d) {
    if (!d) return '—';
    const dt = typeof d === 'string' ? new Date(d) : d;
    return isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Carga una imagen desde URL y devuelve base64 para jsPDF (sin omitir datos).
 * Fallback: intenta LOGO_FOXY_VMS_DEFAULT si logoUrl falla.
 */
function loadImageAsBase64(logoUrl) {
    const url = logoUrl || LOGO_FOXY_VMS_DEFAULT;
    return fetch(url, { mode: 'cors' })
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('Logo no disponible'))))
        .then((blob) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        }))
        .catch(() => fetch(LOGO_FOXY_VMS_DEFAULT, { mode: 'cors' })
            .then((r) => (r.ok ? r.blob() : null))
            .then((blob) => blob ? new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            }) : null))
        .catch(() => null);
}

/**
 * Añade header tipo plantilla: fondo #2C6E91, logo izquierda, expediente derecha.
 */
function addPdfHeaderPlantilla(doc, opts) {
    const { expediente = 'EXP', logoBase64 } = opts;
    doc.setFillColor(COLOR_HEADER);
    doc.rect(0, 0, PAGE_WIDTH_MM, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');

    if (logoBase64) {
        try {
            doc.addImage(logoBase64, 'PNG', MARGIN, 4, 28, 14);
        } catch {
            doc.text('Foxy VMS', MARGIN, 14);
        }
    } else {
        doc.text('Foxy VMS', MARGIN, 14);
    }
    doc.text(expediente, PAGE_WIDTH_MM - MARGIN, 14, { align: 'right' });
    doc.setTextColor(0, 0, 0);
    return 24;
}

/**
 * InfoSection: Fecha, Mascota | Propietario, Correo (borde inferior gris).
 */
function addPdfInfoSection(doc, opts, startY) {
    const { fecha = '', mascota = '', propietario = '', correo = '' } = opts;
    doc.setDrawColor(209, 213, 219);
    doc.line(0, startY, PAGE_WIDTH_MM, startY);
    let y = startY + 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Fecha: ${fecha}`, MARGIN, y);
    doc.text(`Mascota: ${mascota}`, MARGIN, y + 5);
    doc.text(`Propietario: ${propietario}`, PAGE_WIDTH_MM - MARGIN, y, { align: 'right' });
    doc.text(`Correo: ${correo || '—'}`, PAGE_WIDTH_MM - MARGIN, y + 5, { align: 'right' });
    return y + 14;
}

function addPdfSectionTitle(doc, title, y) {
    doc.setFontSize(FONT_SIZE_TITLE);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(44, 110, 145);
    doc.text(title, MARGIN, y);
    doc.setTextColor(0, 0, 0);
    return y + LINE_HEIGHT + 4;
}

function addPdfSubtitle(doc, text, y) {
    doc.setFontSize(FONT_SIZE_SUBTITLE);
    doc.setFont('helvetica', 'bold');
    doc.text(text, MARGIN, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONT_SIZE_NORMAL);
    return y + LINE_HEIGHT + 2;
}

/** Escribe texto completo con salto de línea; devuelve la nueva y (y puede añadir páginas). */
function writeFullText(doc, text, startY, headerOpts, addHeaderFn) {
    if (!text || !String(text).trim()) return startY;
    const lines = doc.splitTextToSize(String(text).trim(), MAX_WIDTH);
    let y = startY;
    const pageTop = 28;
    for (let i = 0; i < lines.length; i++) {
        if (y > PAGE_HEIGHT_MM - 15) {
            doc.addPage('letter');
            y = addHeaderFn(doc, headerOpts);
            y += 4;
        }
        doc.text(lines[i], MARGIN, y);
        y += LINE_HEIGHT;
    }
    return y + 3;
}

/**
 * Exporta el expediente a PDF con layout de plantilla. No se omite ningún procedimiento, vacuna ni dato.
 * SOAP: cada evaluación con fecha, de más reciente a más antigua.
 */
export async function exportExpedienteToPDF(data, tenant = {}) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const fechaGen = formatDateLong(new Date());
    const expedienteNum = `EXP ${(data.pet?.name || 'P').replace(/\s+/g, '-')}-${(data.pet?.id || '').toString().slice(0, 8)}`;

    const logoUrl = tenant.logo_url || LOGO_FOXY_VMS_DEFAULT;
    const logoBase64 = await loadImageAsBase64(logoUrl);

    const headerOpts = {
        expediente: expedienteNum,
        logoBase64,
        fecha: fechaGen,
        mascota: data.pet?.name || '—',
        propietario: data.pet?.ownerName || '—',
        correo: data.pet?.ownerEmail || '—'
    };

    /** Encabezado + InfoSection en cada nueva página (plantilla). */
    const addFullPageTop = (d, o) => {
        let yy = addPdfHeaderPlantilla(d, { ...o, logoBase64: o.logoBase64 });
        return addPdfInfoSection(d, o, yy);
    };

    let y = addPdfHeaderPlantilla(doc, headerOpts);
    y = addPdfInfoSection(doc, headerOpts, y);
    y += 6;

    // ——— Página 1: Evaluación SOAP (cada evaluación con fecha; más reciente primero) ———
    y = addPdfSectionTitle(doc, 'Evaluación SOAP', y);
    const soapItems = data.sections?.soap || [];
    if (soapItems.length === 0) {
        doc.setFontSize(FONT_SIZE_NORMAL);
        doc.text('Sin evaluaciones registradas.', MARGIN, y);
        y += LINE_HEIGHT + 8;
    } else {
        for (const item of soapItems) {
            const evalDate = item.date || '—';
            const evalTime = item.time ? ` ${item.time}` : '';
            y = addPdfSubtitle(doc, `Fecha de evaluación: ${evalDate}${evalTime}`, y);
            y = writeFullText(doc, `S - Subjetivo\n${item.subjective || '—'}`, y, headerOpts, addFullPageTop);
            y = writeFullText(doc, `O - Objetivo\n${item.objective || '—'}`, y, headerOpts, addFullPageTop);
            y = writeFullText(doc, `A - Análisis\n${item.analysis || '—'}`, y, headerOpts, addFullPageTop);
            y = writeFullText(doc, `P - Plan\n${item.plan || '—'}`, y, headerOpts, addFullPageTop);
            y += 8;
        }
    }

    // ——— Página 2: Vacunas y Desparasitación ———
    doc.addPage('letter');
    y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
    y = addPdfInfoSection(doc, headerOpts, y);
    y += 6;
    y = addPdfSectionTitle(doc, 'Vacunas y Desparasitación', y);

    const vacunas = data.sections?.vacunacion || [];
    y = addPdfSubtitle(doc, 'Vacunas', y);
    const colW = [28, 45, 30, 38, 45];
    const headersVac = ['Fecha', 'Vacuna', 'Lote', 'Próxima Dosis', 'Veterinario'];
    doc.setFillColor(44, 110, 145);
    doc.rect(MARGIN, y - 4, MAX_WIDTH, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    let x = MARGIN + 2;
    headersVac.forEach((h, i) => { doc.text(h, x, y + 1); x += colW[i]; });
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    y += 8;
    if (vacunas.length === 0) {
        doc.text('Sin registros.', MARGIN + 2, y);
        y += 10;
    } else {
        for (const row of vacunas) {
            if (y > PAGE_HEIGHT_MM - 20) {
                doc.addPage('letter');
                y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
                y = addPdfInfoSection(doc, headerOpts, y);
                y += 10;
            }
            doc.setFontSize(9);
            const cells = [
                formatDateShort(row.administration_date),
                row.vaccine_name || '—',
                row.batch_number || '—',
                formatDateShort(row.next_due_date),
                row.veterinarian_id ? `ID ${row.veterinarian_id}` : (row.notes || '—').slice(0, 20)
            ];
            x = MARGIN + 2;
            cells.forEach((c, i) => { doc.text(String(c).slice(0, colW[i] / 2.5), x, y + 1); x += colW[i]; });
            y += 6;
        }
        y += 4;
        for (const row of vacunas) {
            if ((row.notes || '').trim()) {
                y = addPdfSubtitle(doc, `Notas - ${formatDateShort(row.administration_date)}: ${(row.vaccine_name || 'Vacuna')}`, y);
                y = writeFullText(doc, row.notes, y, headerOpts, addFullPageTop);
                y += 3;
            }
        }
        y += 6;
    }

    const desparasitacion = data.sections?.desparasitacion || [];
    y = addPdfSubtitle(doc, 'Desparasitación', y);
    const headersDew = ['Fecha', 'Producto', 'Dosis', 'Próxima Dosis', 'Veterinario'];
    doc.setFillColor(44, 110, 145);
    doc.rect(MARGIN, y - 4, MAX_WIDTH, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    x = MARGIN + 2;
    headersDew.forEach((h, i) => { doc.text(h, x, y + 1); x += colW[i]; });
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    y += 8;
    if (desparasitacion.length === 0) {
        doc.text('Sin registros.', MARGIN + 2, y);
        y += 10;
    } else {
        for (const row of desparasitacion) {
            if (y > PAGE_HEIGHT_MM - 20) {
                doc.addPage('letter');
                y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
                y = addPdfInfoSection(doc, headerOpts, y);
                y += 10;
            }
            const cells = [
                formatDateShort(row.administration_date),
                row.product_name || '—',
                row.dose || '—',
                formatDateShort(row.next_due_date),
                row.veterinarian_id ? `ID ${row.veterinarian_id}` : (row.notes || '—').slice(0, 20)
            ];
            x = MARGIN + 2;
            cells.forEach((c, i) => { doc.text(String(c).slice(0, colW[i] / 2.5), x, y + 1); x += colW[i]; });
            y += 6;
        }
        y += 4;
        for (const row of desparasitacion) {
            if ((row.notes || '').trim()) {
                y = addPdfSubtitle(doc, `Notas - ${formatDateShort(row.administration_date)}: ${(row.product_name || 'Producto')}`, y);
                y = writeFullText(doc, row.notes, y, headerOpts, addFullPageTop);
                y += 3;
            }
        }
        y += 6;
    }

    // ——— Página 3: Procedimientos Quirúrgicos ———
    doc.addPage('letter');
    y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
    y = addPdfInfoSection(doc, headerOpts, y);
    y += 6;
    y = addPdfSectionTitle(doc, 'Procedimientos Quirúrgicos', y);

    const procedimientos = data.sections?.procedimientos || [];
    const colWProc = [28, 55, 40, 50];
    const headersProc = ['Fecha', 'Procedimiento', 'Anestesia', 'Cirujano'];
    doc.setFillColor(44, 110, 145);
    doc.rect(MARGIN, y - 4, MAX_WIDTH, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    x = MARGIN + 2;
    headersProc.forEach((h, i) => { doc.text(h, x, y + 1); x += colWProc[i]; });
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    y += 8;
    if (procedimientos.length === 0) {
        doc.text('Sin registros.', MARGIN + 2, y);
        y += 10;
    } else {
        for (const row of procedimientos) {
            if (y > PAGE_HEIGHT_MM - 20) {
                doc.addPage('letter');
                y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
                y = addPdfInfoSection(doc, headerOpts, y);
                y += 10;
            }
            const cells = [
                formatDateShort(row.procedure_date),
                row.procedure_name || '—',
                row.notes ? String(row.notes).slice(0, 25) : '—',
                row.surgeon_id ? `ID ${row.surgeon_id}` : '—'
            ];
            x = MARGIN + 2;
            cells.forEach((c, i) => { doc.text(String(c).slice(0, colWProc[i] / 2.2), x, y + 1); x += colWProc[i]; });
            y += 6;
        }
        y += 4;
        for (const row of procedimientos) {
            if ((row.notes || '').trim()) {
                y = addPdfSubtitle(doc, `Notas - ${formatDateShort(row.procedure_date)}: ${(row.procedure_name || '')}`, y);
                y = writeFullText(doc, row.notes, y, headerOpts, addHeaderOnly);
                y += 4;
            }
        }
    }

    // ——— Página 4: Exámenes Complementarios ———
    doc.addPage('letter');
    y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
    y = addPdfInfoSection(doc, headerOpts, y);
    y += 6;
    y = addPdfSectionTitle(doc, 'Exámenes Complementarios', y);

    const examenes = data.sections?.examenes || [];
    y = addPdfSubtitle(doc, 'Exámenes de Laboratorio', y);
    const colWEx = [28, 45, 60, 45];
    const headersEx = ['Fecha', 'Tipo de Examen', 'Resultados', 'Observaciones'];
    doc.setFillColor(44, 110, 145);
    doc.rect(MARGIN, y - 4, MAX_WIDTH, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    x = MARGIN + 2;
    headersEx.forEach((h, i) => { doc.text(h, x, y + 1); x += colWEx[i]; });
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    y += 8;
    if (examenes.length === 0) {
        doc.text('Sin registros.', MARGIN + 2, y);
    } else {
        for (const row of examenes) {
            if (y > PAGE_HEIGHT_MM - 20) {
                doc.addPage('letter');
                y = addPdfHeaderPlantilla(doc, { ...headerOpts, logoBase64 });
                y = addPdfInfoSection(doc, headerOpts, y);
                y += 10;
            }
            const res = (row.results_text || row.results || row.notes || '—').toString();
            const obs = (row.notes || row.interpretation || '—').toString();
            const cells = [
                formatDateShort(row.test_date),
                row.test_name || row.test_type || '—',
                res.slice(0, 35),
                obs.slice(0, 35)
            ];
            x = MARGIN + 2;
            cells.forEach((c, i) => { doc.text(String(c).slice(0, colWEx[i] / 2.2), x, y + 1); x += colWEx[i]; });
            y += 6;
        }
        y += 4;
        for (const row of examenes) {
            const fullText = [row.results_text, row.interpretation, row.notes].filter(Boolean).join('\n');
            if (fullText.trim()) {
                y = addPdfSubtitle(doc, `${row.test_name || row.test_type || 'Examen'} - ${formatDateShort(row.test_date)}`, y);
                y = writeFullText(doc, fullText, y, headerOpts, addHeaderOnly);
                y += 4;
            }
        }
    }

    return doc.output('blob');
}

/**
 * Exporta el expediente a DOCX. No se omite ningún dato. SOAP: más reciente primero, cada uno con fecha.
 */
export async function exportExpedienteToDOCX(data, tenant = {}) {
    const fechaGen = formatDateLong(new Date());
    const expedienteNum = `EXP ${(data.pet?.name || 'P').replace(/\s+/g, '-')}-${(data.pet?.id || '').toString().slice(0, 8)}`;
    const children = [];

    children.push(
        new Paragraph({
            text: expedienteNum,
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.LEFT
        }),
        new Paragraph({ text: 'Foxy VMS', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({
            children: [
                new TextRun({ text: `Fecha: ${fechaGen}`, break: 1 }),
                new TextRun({ text: `Mascota: ${data.pet?.name || ''}`, break: 1 }),
                new TextRun({ text: `Propietario: ${data.pet?.ownerName || ''}`, break: 1 }),
                new TextRun({ text: `Correo: ${data.pet?.ownerEmail || '—'}` })
            ]
        }),
        new Paragraph({ children: [new PageBreak()] })
    );

    const soapItems = data.sections?.soap || [];
    children.push(new Paragraph({ text: 'Evaluación SOAP', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }));
    if (soapItems.length === 0) {
        children.push(new Paragraph({ text: 'Sin evaluaciones registradas.' }));
    } else {
        for (const item of soapItems) {
            const evalDate = item.date || '—';
            const evalTime = item.time ? ` ${item.time}` : '';
            children.push(
                new Paragraph({ text: `Fecha de evaluación: ${evalDate}${evalTime}`, heading: HeadingLevel.HEADING_3 }),
                new Paragraph({ text: `S - Subjetivo: ${item.subjective || '—'}` }),
                new Paragraph({ text: `O - Objetivo: ${item.objective || '—'}` }),
                new Paragraph({ text: `A - Análisis: ${item.analysis || '—'}` }),
                new Paragraph({ text: `P - Plan: ${item.plan || '—'}` })
            );
        }
    }

    children.push(new Paragraph({ text: 'Vacunas y Desparasitación', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }));
    const vacunas = data.sections?.vacunacion || [];
    if (vacunas.length === 0) {
        children.push(new Paragraph({ text: 'Vacunas: Sin registros.' }));
    } else {
        children.push(new Paragraph({ text: 'Vacunas:', heading: HeadingLevel.HEADING_3 }));
        for (const row of vacunas) {
            children.push(new Paragraph({
                text: `${formatDateShort(row.administration_date)} — ${row.vaccine_name || '—'} | Lote: ${row.batch_number || '—'} | Próxima: ${formatDateShort(row.next_due_date)} | ${row.notes || ''}`
            }));
        }
    }
    const desparasitacion = data.sections?.desparasitacion || [];
    if (desparasitacion.length === 0) {
        children.push(new Paragraph({ text: 'Desparasitación: Sin registros.' }));
    } else {
        children.push(new Paragraph({ text: 'Desparasitación:', heading: HeadingLevel.HEADING_3 }));
        for (const row of desparasitacion) {
            children.push(new Paragraph({
                text: `${formatDateShort(row.administration_date)} — ${row.product_name || '—'} | Dosis: ${row.dose || '—'} | Próxima: ${formatDateShort(row.next_due_date)} | ${row.notes || ''}`
            }));
        }
    }

    children.push(new Paragraph({ text: 'Procedimientos Quirúrgicos', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }));
    const procedimientos = data.sections?.procedimientos || [];
    if (procedimientos.length === 0) {
        children.push(new Paragraph({ text: 'Sin registros.' }));
    } else {
        for (const row of procedimientos) {
            children.push(new Paragraph({
                text: `${formatDateShort(row.procedure_date)} — ${row.procedure_name || '—'}. ${row.notes || ''}`
            }));
        }
    }

    children.push(new Paragraph({ text: 'Exámenes Complementarios', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }));
    const examenes = data.sections?.examenes || [];
    if (examenes.length === 0) {
        children.push(new Paragraph({ text: 'Sin registros.' }));
    } else {
        for (const row of examenes) {
            children.push(new Paragraph({
                text: `${formatDateShort(row.test_date)} — ${row.test_name || row.test_type || '—'}. ${row.results_text || ''} ${row.interpretation || ''} ${row.notes || ''}`
            }));
        }
    }

    const doc = new Document({
        sections: [{ children }]
    });
    return await Packer.toBlob(doc);
}
