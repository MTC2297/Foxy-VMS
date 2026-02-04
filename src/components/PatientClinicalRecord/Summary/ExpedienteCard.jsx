import React, { useMemo, useState } from 'react';
import { useTenant } from '../../../contexts/TenantContext';
import { useToast } from '../../../contexts/ToastContext';
import { buildExpedienteData } from '../../../lib/expedienteBuilder';
import { exportExpedienteToPDF, exportExpedienteToDOCX } from '../../../lib/expedienteExport';

const ExpedienteCard = React.memo(({
    patient,
    vaccines = [],
    deworming = [],
    laboratoryTests = [],
    surgicalProcedures = [],
    history = []
}) => {
    const { currentTenant } = useTenant();
    const { showSuccess, showError } = useToast();
    const [exportingPdf, setExportingPdf] = useState(false);
    const [exportingDocx, setExportingDocx] = useState(false);

    const expedienteData = useMemo(() => buildExpedienteData({
        patient,
        vaccines,
        deworming,
        laboratoryTests,
        surgicalProcedures,
        history
    }), [patient, vaccines, deworming, laboratoryTests, surgicalProcedures, history]);

    const tenant = useMemo(() => ({
        name: currentTenant?.name || '',
        logo_url: currentTenant?.logo_url || null
    }), [currentTenant?.name, currentTenant?.logo_url]);

    const handleDownloadPdf = async () => {
        if (!patient?.name) return;
        setExportingPdf(true);
        try {
            const blob = await exportExpedienteToPDF(expedienteData, tenant);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Expediente_${(patient.name || 'paciente').replace(/\s+/g, '_')}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
            showSuccess('Expediente descargado en PDF correctamente.');
        } catch (err) {
            showError(err?.message || 'Error al generar el PDF del expediente.');
        } finally {
            setExportingPdf(false);
        }
    };

    const handleDownloadDocx = async () => {
        if (!patient?.name) return;
        setExportingDocx(true);
        try {
            const blob = await exportExpedienteToDOCX(expedienteData, tenant);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Expediente_${(patient.name || 'paciente').replace(/\s+/g, '_')}.docx`;
            a.click();
            URL.revokeObjectURL(url);
            showSuccess('Expediente descargado en DOCX correctamente.');
        } catch (err) {
            showError(err?.message || 'Error al generar el DOCX del expediente.');
        } finally {
            setExportingDocx(false);
        }
    };

    const petName = patient?.name || 'Paciente';
    const { sections } = expedienteData;
    const counts = {
        soap: sections.soap?.length ?? 0,
        vacunacion: sections.vacunacion?.length ?? 0,
        desparasitacion: sections.desparasitacion?.length ?? 0,
        procedimientos: sections.procedimientos?.length ?? 0,
        examenes: sections.examenes?.length ?? 0
    };

    return (
        <div className="expediente-card foxy-glass" data-testid="expediente-card">
            <div className="expediente-card-header">
                <h3 className="expediente-card-title">
                    <i className="fi fi-ts-folder" aria-hidden></i>
                    Expediente ({petName})
                </h3>
            </div>
            <div className="expediente-card-actions">
                <button
                    type="button"
                    className="expediente-btn expediente-btn-pdf"
                    onClick={handleDownloadPdf}
                    disabled={exportingPdf}
                    aria-label="Descargar expediente en PDF"
                >
                    {exportingPdf ? (
                        <span className="expediente-btn-label">Generando…</span>
                    ) : (
                        <>
                            <i className="fi fi-ts-file-pdf" aria-hidden></i>
                            <span className="expediente-btn-label">Descargar PDF</span>
                        </>
                    )}
                </button>
                <button
                    type="button"
                    className="expediente-btn expediente-btn-docx"
                    onClick={handleDownloadDocx}
                    disabled={exportingDocx}
                    aria-label="Descargar expediente en DOCX"
                >
                    {exportingDocx ? (
                        <span className="expediente-btn-label">Generando…</span>
                    ) : (
                        <>
                            <i className="fi fi-ts-file" aria-hidden></i>
                            <span className="expediente-btn-label">Descargar DOCX</span>
                        </>
                    )}
                </button>
            </div>
            <div className="expediente-preview" aria-label="Resumen del expediente">
                <ul className="expediente-preview-list">
                    <li><span className="expediente-preview-label">SOAP:</span> {counts.soap} registro(s)</li>
                    <li><span className="expediente-preview-label">Vacunación:</span> {counts.vacunacion} registro(s)</li>
                    <li><span className="expediente-preview-label">Desparasitación:</span> {counts.desparasitacion} registro(s)</li>
                    <li><span className="expediente-preview-label">Procedimientos:</span> {counts.procedimientos} registro(s)</li>
                    <li><span className="expediente-preview-label">Exámenes:</span> {counts.examenes} registro(s)</li>
                </ul>
            </div>
        </div>
    );
});

ExpedienteCard.displayName = 'ExpedienteCard';

export default ExpedienteCard;
