import React, { useState, useRef, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { uploadPatientFile } from '../../../lib/storage';
import FoxySelect from '../../ui/FoxySelect';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';

const SOAPForm = React.memo(({ 
    patient, 
    tenantId, 
    staffMembers,
    initialData = null,
    onSave,
    onCancel 
}) => {
    const { showSuccess, showError } = useToast();
    const [soapData, setSoapData] = useState({
        subjective: '',
        symptom_onset: '',
        symptom_evolution: '',
        current_symptoms: '',
        feeding: '',
        water_intake: '',
        exercise: '',
        behavior: '',
        environment: '',
        travel_history: '',
        objective: '',
        weight: '',
        temp: '',
        heart_rate: '',
        respiratory_rate: '',
        mucous_membranes: '',
        capillary_refill_time: '',
        abdominal_palpation: '',
        cardiopulmonary_exam: '',
        skin_coat: '',
        lymph_nodes: '',
        pain_mobility: '',
        analysis: '',
        presumptive_diagnosis: '',
        differential_diagnosis: '',
        definitive_diagnosis: '',
        plan: '',
        consultation_reason: '',
        veterinarian_id: '',
        veterinarian_license: '',
        digital_signature: ''
    });

    const [soapFiles, setSoapFiles] = useState([]);
    const signatureCanvasRef = useRef(null);
    const [isSigning, setIsSigning] = useState(false);
    const [hasSignature, setHasSignature] = useState(false);

    // Cargar datos iniciales si existen
    useEffect(() => {
        if (initialData) {
            setSoapData(initialData);
            if (initialData.digital_signature) {
                setHasSignature(true);
            }
        }
    }, [initialData]);

    // Guardado automático
    useFormAutoSave('soap', soapData, patient?.id, true);

    // Inicializar canvas cuando se monta
    useEffect(() => {
        if (signatureCanvasRef.current) {
            const canvas = signatureCanvasRef.current;
            const ctx = canvas.getContext('2d');
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        }
    }, []);

    const handleSignatureStart = (e) => {
        e.preventDefault();
        if (!signatureCanvasRef.current) return;
        
        const canvas = signatureCanvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        
        const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
        const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
        
        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsSigning(true);
    };

    const handleSignatureMove = (e) => {
        if (!isSigning || !signatureCanvasRef.current) return;
        e.preventDefault();
        
        const canvas = signatureCanvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        
        const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
        const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
        
        ctx.lineTo(x, y);
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    };

    const handleSignatureEnd = () => {
        if (!signatureCanvasRef.current) return;
        setIsSigning(false);
        const dataURL = signatureCanvasRef.current.toDataURL('image/png');
        setSoapData({ ...soapData, digital_signature: dataURL });
        setHasSignature(true);
    };

    const clearSignature = () => {
        if (!signatureCanvasRef.current) return;
        const ctx = signatureCanvasRef.current.getContext('2d');
        ctx.clearRect(0, 0, signatureCanvasRef.current.width, signatureCanvasRef.current.height);
        setSoapData({ ...soapData, digital_signature: '' });
        setHasSignature(false);
    };

    const resetForm = () => {
        setSoapData({
            subjective: '',
            symptom_onset: '',
            symptom_evolution: '',
            current_symptoms: '',
            feeding: '',
            water_intake: '',
            exercise: '',
            behavior: '',
            environment: '',
            travel_history: '',
            objective: '',
            weight: '',
            temp: '',
            heart_rate: '',
            respiratory_rate: '',
            mucous_membranes: '',
            capillary_refill_time: '',
            abdominal_palpation: '',
            cardiopulmonary_exam: '',
            skin_coat: '',
            lymph_nodes: '',
            pain_mobility: '',
            analysis: '',
            presumptive_diagnosis: '',
            differential_diagnosis: '',
            definitive_diagnosis: '',
            plan: '',
            consultation_reason: '',
            veterinarian_id: '',
            veterinarian_license: '',
            digital_signature: ''
        });
        setSoapFiles([]);
        setHasSignature(false);
        setIsSigning(false);
        if (signatureCanvasRef.current) {
            const ctx = signatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, signatureCanvasRef.current.width, signatureCanvasRef.current.height);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Guardar en BD (tabla clinical_notes)
            const { data, error } = await supabase
                .from('clinical_notes')
                .insert([{
                    patient_id: patient.id,
                    subjective: soapData.subjective,
                    objective: soapData.objective,
                    analysis: soapData.analysis,
                    plan: soapData.plan,
                    consultation_reason: soapData.consultation_reason || null,
                    veterinarian_id: soapData.veterinarian_id || null,
                    veterinarian_license: soapData.veterinarian_license || null,
                    digital_signature: soapData.digital_signature || null,
                    vitals: {
                        weight: soapData.weight || null,
                        temp: soapData.temp || null,
                        heart_rate: soapData.heart_rate || null,
                        respiratory_rate: soapData.respiratory_rate || null,
                        mucous_membranes: soapData.mucous_membranes || null,
                        capillary_refill_time: soapData.capillary_refill_time || null,
                        abdominal_palpation: soapData.abdominal_palpation || null,
                        cardiopulmonary_exam: soapData.cardiopulmonary_exam || null,
                        skin_coat: soapData.skin_coat || null,
                        lymph_nodes: soapData.lymph_nodes || null,
                        pain_mobility: soapData.pain_mobility || null
                    },
                    anamnesis: {
                        symptom_onset: soapData.symptom_onset || null,
                        symptom_evolution: soapData.symptom_evolution || null,
                        current_symptoms: soapData.current_symptoms || null,
                        feeding: soapData.feeding || null,
                        water_intake: soapData.water_intake || null,
                        exercise: soapData.exercise || null,
                        behavior: soapData.behavior || null,
                        environment: soapData.environment || null,
                        travel_history: soapData.travel_history || null
                    },
                    diagnosis: {
                        presumptive_diagnosis: soapData.presumptive_diagnosis || null,
                        differential_diagnosis: soapData.differential_diagnosis || null,
                        definitive_diagnosis: soapData.definitive_diagnosis || null
                    }
                }])
                .select('*')
                .single();

            if (error) throw error;

            // Subir adjuntos (opcional)
            if (soapFiles.length > 0) {
                for (const file of soapFiles) {
                    const uploaded = await uploadPatientFile({ patientId: patient.id, file, prefix: 'soap' });
                    await supabase.from('media_attachments').insert([{
                        patient_id: patient.id,
                        clinical_note_id: data.id,
                        type: file.type?.startsWith('image/') ? 'image' : 'file',
                        file_path: uploaded.path,
                        file_name: file.name,
                        mime_type: file.type || null
                    }]);
                }
            }

            clearFormData('soap', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess(soapFiles.length > 0 ? 'Nota SOAP y adjuntos guardados.' : 'Nota SOAP guardada en historial.');
        } catch (error) {
            showError('Error al guardar nota SOAP: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('soap', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form" onSubmit={handleSubmit}>
            {/* Información Legal */}
            <div className="soap-legal-section foxy-glass" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
                <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Información Legal</h4>
                <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                        <label><i className="fi fi-ts-clipboard-question"></i> Motivo de Consulta</label>
                        <input
                            type="text"
                            placeholder="Ej: Revisión anual, vacunación, enfermedad..."
                            value={soapData.consultation_reason}
                            onChange={(e) => setSoapData({ ...soapData, consultation_reason: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label><i className="fi fi-ts-user-doctor"></i> Veterinario Responsable</label>
                        <FoxySelect
                            value={soapData.veterinarian_id}
                            onChange={(val) => {
                                const selectedVet = staffMembers.find(s => s.id === val);
                                setSoapData({
                                    ...soapData,
                                    veterinarian_id: val,
                                    veterinarian_license: selectedVet?.license_number || ''
                                });
                            }}
                            options={[
                                { value: '', label: 'Seleccionar veterinario...' },
                                ...(staffMembers && staffMembers.length > 0
                                    ? staffMembers.map(vet => ({
                                        value: vet.id,
                                        label: `${vet.name}${vet.specialty ? ` - ${vet.specialty}` : ''}`
                                    }))
                                    : [{ value: '', label: 'No hay veterinarios disponibles', disabled: true }]
                                )
                            ]}
                            placeholder="Seleccionar veterinario"
                        />
                    </div>
                </div>
                {soapData.veterinarian_id && (
                    <div className="form-group" style={{ marginTop: '0.5rem' }}>
                        <label><i className="fi fi-ts-id-card"></i> Cédula Profesional</label>
                        <input
                            type="text"
                            placeholder="Número de cédula profesional"
                            value={soapData.veterinarian_license}
                            onChange={(e) => setSoapData({ ...soapData, veterinarian_license: e.target.value })}
                        />
                    </div>
                )}
                <div className="form-group" style={{ marginTop: '1rem' }}>
                    <label><i className="fi fi-ts-signature"></i> Firma Digital del Veterinario (Opcional)</label>
                    <div style={{ border: '2px dashed var(--glass-border)', borderRadius: '8px', padding: '1rem', backgroundColor: 'var(--glass-bg)', marginTop: '0.5rem' }}>
                        <canvas
                            ref={signatureCanvasRef}
                            width={600}
                            height={150}
                            style={{
                                width: '100%',
                                maxWidth: '600px',
                                height: '150px',
                                border: '1px solid var(--glass-border)',
                                borderRadius: '4px',
                                backgroundColor: '#fff',
                                cursor: 'crosshair',
                                touchAction: 'none'
                            }}
                            onMouseDown={handleSignatureStart}
                            onMouseMove={handleSignatureMove}
                            onMouseUp={handleSignatureEnd}
                            onMouseLeave={handleSignatureEnd}
                            onTouchStart={handleSignatureStart}
                            onTouchMove={handleSignatureMove}
                            onTouchEnd={handleSignatureEnd}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                            <button
                                type="button"
                                onClick={clearSignature}
                                className="btn-secondary"
                                style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
                            >
                                <i className="fi fi-ts-eraser"></i> Limpiar Firma
                            </button>
                            {hasSignature && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success-color)', fontSize: '0.85rem' }}>
                                    <i className="fi fi-ts-check-circle"></i> Firma capturada
                                </span>
                            )}
                        </div>
                        <small style={{ display: 'block', marginTop: '0.5rem', opacity: 0.7, fontSize: '0.8rem' }}>
                            Firma en el área de arriba. La firma se guardará automáticamente al guardar la nota.
                        </small>
                    </div>
                </div>
            </div>

            {/* Campos SOAP principales - Versión simplificada */}
            <div className="soap-grid">
                <div className="form-group">
                    <label><i className="fi fi-ts-user-nurse"></i> S - Subjetivo (Anamnesis)</label>
                    <textarea
                        placeholder="Anamnesis completa - Lo que el dueño reporta (síntomas, evolución, alimentación, hábitos, ambiente)..."
                        value={soapData.subjective}
                        onChange={(e) => setSoapData({ ...soapData, subjective: e.target.value })}
                        required
                        rows="4"
                    ></textarea>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-stethoscope"></i> O - Objetivo (Examen Físico)</label>
                    <textarea
                        placeholder="Examen físico completo - Hallazgos clínicos objetivos (signos vitales, exploración, palpación, auscultación)..."
                        value={soapData.objective}
                        onChange={(e) => setSoapData({ ...soapData, objective: e.target.value })}
                        required
                        rows="4"
                    ></textarea>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-clipboard-list-check"></i> A - Análisis (Diagnóstico)</label>
                    <textarea
                        placeholder="Análisis completo - Interpretación médica, diagnóstico, consideraciones..."
                        value={soapData.analysis}
                        onChange={(e) => setSoapData({ ...soapData, analysis: e.target.value })}
                        required
                        rows="4"
                    ></textarea>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-treatment"></i> P - Plan (Tratamiento)</label>
                    <textarea
                        placeholder="Medicamentos, dosis y seguimiento..."
                        value={soapData.plan}
                        onChange={(e) => setSoapData({ ...soapData, plan: e.target.value })}
                        required
                    ></textarea>
                </div>
            </div>

            {/* Adjuntos */}
            <div className="form-group" style={{ marginTop: '1rem' }}>
                <label><i className="fi fi-ts-camera"></i> Adjuntar fotos/archivos (opcional)</label>
                <input
                    type="file"
                    multiple
                    onChange={(e) => setSoapFiles(Array.from(e.target.files || []))}
                />
                {soapFiles.length > 0 && (
                    <div style={{ marginTop: '0.5rem', opacity: 0.85, fontSize: '0.9rem' }}>
                        {soapFiles.map((f, idx) => (
                            <div key={`${f.name}_${idx}`}>- {f.name}</div>
                        ))}
                    </div>
                )}
            </div>

            {/* Botones */}
            <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <button type="submit" className="btn-save-form">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    Guardar
                </button>
                <button type="button" className="btn-cancel-form" onClick={handleCancel}>
                    Cancelar
                </button>
            </div>
        </form>
    );
});

SOAPForm.displayName = 'SOAPForm';

export default SOAPForm;
