/**
 * Construye el objeto unificado del expediente a partir de datos del paciente
 * y sus secciones (SOAP, Vacunación, Desparasitación, Procedimientos, Exámenes).
 * Expediente médico: no se omite ningún dato. Orden: más reciente primero por fecha
 * (SOAP: cada evaluación con fecha, de la más reciente a la más antigua).
 * @param {Object} params
 * @param {Object} params.patient - Paciente { id, name, owner_name, owner_email?, ... }
 * @param {Array} params.vaccines - Vacunaciones
 * @param {Array} params.deworming - Desparasitaciones
 * @param {Array} params.laboratoryTests - Exámenes de laboratorio
 * @param {Array} params.surgicalProcedures - Procedimientos quirúrgicos
 * @param {Array} params.history - Historial clínico (notas SOAP + citas; solo se usan las SOAP)
 * @returns {{ pet: Object, sections: Object }}
 */
export function buildExpedienteData({
    patient,
    vaccines = [],
    deworming = [],
    laboratoryTests = [],
    surgicalProcedures = [],
    history = []
}) {
    if (!patient) {
        return {
            pet: { id: null, name: '', ownerName: '', ownerEmail: '' },
            sections: { soap: [], vacunacion: [], desparasitacion: [], procedimientos: [], examenes: [] }
        };
    }

    const pet = {
        id: patient.id,
        name: patient.name || '',
        ownerName: patient.owner_name || '',
        ownerEmail: patient.owner_email || ''
    };

    const soap = (history || [])
        .filter((item) => item.fullData && (item.fullData.subjective !== undefined || item.fullData.objective !== undefined || item.fullData.analysis !== undefined || item.fullData.plan !== undefined))
        .map((item) => ({
            id: item.id,
            date: item.date || (item.fullData?.created_at ? new Date(item.fullData.created_at).toISOString().split('T')[0] : ''),
            time: item.time || '',
            subjective: item.fullData?.subjective || '',
            objective: item.fullData?.objective || '',
            analysis: item.fullData?.analysis || '',
            plan: item.fullData?.plan || '',
            created_at: item.fullData?.created_at
        }))
        .sort((a, b) => {
            const dA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const dB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return dB - dA;
        });

    const vacunacion = [...(vaccines || [])].sort((a, b) => {
        const dA = a.administration_date ? new Date(a.administration_date).getTime() : 0;
        const dB = b.administration_date ? new Date(b.administration_date).getTime() : 0;
        return dB - dA;
    });

    const desparasitacion = [...(deworming || [])].sort((a, b) => {
        const dA = a.administration_date ? new Date(a.administration_date).getTime() : 0;
        const dB = b.administration_date ? new Date(b.administration_date).getTime() : 0;
        return dB - dA;
    });

    const procedimientos = [...(surgicalProcedures || [])].sort((a, b) => {
        const dA = a.procedure_date ? new Date(a.procedure_date).getTime() : 0;
        const dB = b.procedure_date ? new Date(b.procedure_date).getTime() : 0;
        return dB - dA;
    });

    const examenes = [...(laboratoryTests || [])].sort((a, b) => {
        const dA = a.test_date ? new Date(a.test_date).getTime() : (a.created_at ? new Date(a.created_at).getTime() : 0);
        const dB = b.test_date ? new Date(b.test_date).getTime() : (b.created_at ? new Date(b.created_at).getTime() : 0);
        return dB - dA;
    });

    return {
        pet,
        sections: { soap, vacunacion, desparasitacion, procedimientos, examenes }
    };
}
