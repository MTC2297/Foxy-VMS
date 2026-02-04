import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import FoxySelect from '../../ui/FoxySelect';
import FoxyDatePicker from '../../ui/FoxyDatePicker';
import { useFormAutoSave, clearFormData } from '../hooks/useFormAutoSave';
import { useToast } from '../../../contexts/ToastContext';

const ConsentForm = React.memo(({ 
    patient, 
    tenantId, 
    staffMembers,
    onSave,
    onCancel,
    initialData = null
}) => {
    const [consentData, setConsentData] = useState({
        consent_type: 'surgery',
        procedure_name: '',
        procedure_description: '',
        risks: '',
        benefits: '',
        alternatives: '',
        owner_name: '',
        owner_relationship: 'owner',
        owner_id_number: '',
        owner_phone: '',
        owner_email: '',
        owner_signature: '',
        veterinarian_id: '',
        veterinarian_license: '',
        veterinarian_signature: '',
        witness1_name: '',
        witness2_name: '',
        expiration_date: '',
        notes: ''
    });

    const ownerSignatureCanvasRef = useRef(null);
    const vetSignatureCanvasRef = useRef(null);
    const [isSigningOwner, setIsSigningOwner] = useState(false);
    const [isSigningVet, setIsSigningVet] = useState(false);
    const [hasOwnerSignature, setHasOwnerSignature] = useState(false);
    const [hasVetSignature, setHasVetSignature] = useState(false);

    useEffect(() => {
        if (initialData) {
            setConsentData(initialData);
            if (initialData.owner_signature) setHasOwnerSignature(true);
            if (initialData.veterinarian_signature) setHasVetSignature(true);
        }
        if (patient?.owner_name && !initialData) {
            setConsentData(prev => ({ ...prev, owner_name: patient.owner_name }));
        }
    }, [initialData, patient?.owner_name]);

    useFormAutoSave('consent', consentData, patient?.id, true);

    useEffect(() => {
        if (ownerSignatureCanvasRef.current) {
            const ctx = ownerSignatureCanvasRef.current.getContext('2d');
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        }
        if (vetSignatureCanvasRef.current) {
            const ctx = vetSignatureCanvasRef.current.getContext('2d');
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        }
    }, []);

    const getEventCoordinates = (e, canvas) => {
        const rect = canvas.getBoundingClientRect();
        if (e.touches && e.touches.length > 0) {
            return {
                x: e.touches[0].clientX - rect.left,
                y: e.touches[0].clientY - rect.top
            };
        }
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    };

    const handleOwnerSignatureStart = (e) => {
        e.preventDefault();
        setIsSigningOwner(true);
        if (!ownerSignatureCanvasRef.current) return;
        const ctx = ownerSignatureCanvasRef.current.getContext('2d');
        const coords = getEventCoordinates(e, ownerSignatureCanvasRef.current);
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
    };

    const handleOwnerSignatureMove = (e) => {
        e.preventDefault();
        if (!isSigningOwner || !ownerSignatureCanvasRef.current) return;
        const ctx = ownerSignatureCanvasRef.current.getContext('2d');
        const coords = getEventCoordinates(e, ownerSignatureCanvasRef.current);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
    };

    const handleOwnerSignatureEnd = () => {
        setIsSigningOwner(false);
        if (ownerSignatureCanvasRef.current) {
            const signatureData = ownerSignatureCanvasRef.current.toDataURL();
            setHasOwnerSignature(true);
            setConsentData({ ...consentData, owner_signature: signatureData });
        }
    };

    const clearOwnerSignature = () => {
        if (ownerSignatureCanvasRef.current) {
            const ctx = ownerSignatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, ownerSignatureCanvasRef.current.width, ownerSignatureCanvasRef.current.height);
            setHasOwnerSignature(false);
            setConsentData({ ...consentData, owner_signature: '' });
        }
    };

    const handleVetSignatureStart = (e) => {
        e.preventDefault();
        setIsSigningVet(true);
        if (!vetSignatureCanvasRef.current) return;
        const ctx = vetSignatureCanvasRef.current.getContext('2d');
        const coords = getEventCoordinates(e, vetSignatureCanvasRef.current);
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
    };

    const handleVetSignatureMove = (e) => {
        e.preventDefault();
        if (!isSigningVet || !vetSignatureCanvasRef.current) return;
        const ctx = vetSignatureCanvasRef.current.getContext('2d');
        const coords = getEventCoordinates(e, vetSignatureCanvasRef.current);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
    };

    const handleVetSignatureEnd = () => {
        setIsSigningVet(false);
        if (vetSignatureCanvasRef.current) {
            const signatureData = vetSignatureCanvasRef.current.toDataURL();
            setHasVetSignature(true);
            setConsentData({ ...consentData, veterinarian_signature: signatureData });
        }
    };

    const clearVetSignature = () => {
        if (vetSignatureCanvasRef.current) {
            const ctx = vetSignatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, vetSignatureCanvasRef.current.width, vetSignatureCanvasRef.current.height);
            setHasVetSignature(false);
            setConsentData({ ...consentData, veterinarian_signature: '' });
        }
    };

    const resetForm = () => {
        setConsentData({
            consent_type: 'surgery',
            procedure_name: '',
            procedure_description: '',
            risks: '',
            benefits: '',
            alternatives: '',
            owner_name: patient?.owner_name || '',
            owner_relationship: 'owner',
            owner_id_number: '',
            owner_phone: '',
            owner_email: '',
            owner_signature: '',
            veterinarian_id: '',
            veterinarian_license: '',
            veterinarian_signature: '',
            witness1_name: '',
            witness2_name: '',
            expiration_date: '',
            notes: ''
        });
        setHasOwnerSignature(false);
        setHasVetSignature(false);
        setIsSigningOwner(false);
        setIsSigningVet(false);
        if (ownerSignatureCanvasRef.current) {
            const ctx = ownerSignatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, ownerSignatureCanvasRef.current.width, ownerSignatureCanvasRef.current.height);
        }
        if (vetSignatureCanvasRef.current) {
            const ctx = vetSignatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, vetSignatureCanvasRef.current.width, vetSignatureCanvasRef.current.height);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const { data, error } = await supabase
                .from('informed_consents')
                .insert([{
                    patient_id: patient.id,
                    consent_type: consentData.consent_type,
                    procedure_name: consentData.procedure_name,
                    procedure_description: consentData.procedure_description || null,
                    risks: consentData.risks || null,
                    benefits: consentData.benefits || null,
                    alternatives: consentData.alternatives || null,
                    owner_name: consentData.owner_name,
                    owner_relationship: consentData.owner_relationship || 'owner',
                    owner_id_number: consentData.owner_id_number || null,
                    owner_phone: consentData.owner_phone || null,
                    owner_email: consentData.owner_email || null,
                    owner_signature: consentData.owner_signature || null,
                    veterinarian_id: consentData.veterinarian_id || null,
                    veterinarian_license: consentData.veterinarian_license || null,
                    veterinarian_signature: consentData.veterinarian_signature || null,
                    witness1_name: consentData.witness1_name || null,
                    witness2_name: consentData.witness2_name || null,
                    consent_date: new Date().toISOString().split('T')[0],
                    expiration_date: consentData.expiration_date || null,
                    notes: consentData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            clearFormData('consent', patient.id);
            window.dispatchEvent(new Event('foxy:form-saved'));
            
            if (onSave) {
                onSave(data);
            }
            
            resetForm();
            showSuccess('Consentimiento informado registrado correctamente.');
        } catch (error) {
            showError('Error al guardar consentimiento informado: ' + error.message);
        }
    };

    const handleCancel = () => {
        clearFormData('consent', patient?.id);
        resetForm();
        if (onCancel) {
            onCancel();
        }
    };

    return (
        <form className="soap-form consent-form foxy-glass" onSubmit={handleSubmit}>
            <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Consentimiento Informado</h4>
                <button 
                    className="btn-secondary" 
                    type="button"
                    onClick={handleCancel}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5"></path>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Volver
                </button>
            </div>

            <div className="soap-grid">
                <div className="form-group">
                    <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Consentimiento *</label>
                    <FoxySelect
                        value={consentData.consent_type}
                        onChange={(val) => setConsentData({ ...consentData, consent_type: val })}
                        options={[
                            { value: 'surgery', label: 'Cirugía' },
                            { value: 'anesthesia', label: 'Anestesia' },
                            { value: 'euthanasia', label: 'Eutanasia' },
                            { value: 'risky_procedure', label: 'Procedimiento de Riesgo' },
                            { value: 'other', label: 'Otro' }
                        ]}
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-file-medical"></i> Nombre del Procedimiento *</label>
                    <input
                        type="text"
                        placeholder="Ej: Ovariohisterectomía, Anestesia general..."
                        value={consentData.procedure_name}
                        onChange={(e) => setConsentData({ ...consentData, procedure_name: e.target.value })}
                        required
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-file-medical-alt"></i> Descripción del Procedimiento</label>
                    <textarea
                        placeholder="Describe detalladamente el procedimiento..."
                        value={consentData.procedure_description}
                        onChange={(e) => setConsentData({ ...consentData, procedure_description: e.target.value })}
                        rows="4"
                    ></textarea>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-exclamation-triangle"></i> Riesgos</label>
                    <textarea
                        placeholder="Describe los riesgos asociados..."
                        value={consentData.risks}
                        onChange={(e) => setConsentData({ ...consentData, risks: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-check-circle"></i> Beneficios</label>
                    <textarea
                        placeholder="Describe los beneficios esperados..."
                        value={consentData.benefits}
                        onChange={(e) => setConsentData({ ...consentData, benefits: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-user"></i> Nombre del Propietario *</label>
                    <input
                        type="text"
                        placeholder="Nombre completo"
                        value={consentData.owner_name}
                        onChange={(e) => setConsentData({ ...consentData, owner_name: e.target.value })}
                        required
                    />
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-id-card"></i> Identificación</label>
                    <input
                        type="text"
                        placeholder="Número de identificación"
                        value={consentData.owner_id_number}
                        onChange={(e) => setConsentData({ ...consentData, owner_id_number: e.target.value })}
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-signature"></i> Firma del Propietario</label>
                    <div style={{ border: '2px dashed var(--glass-border)', borderRadius: '8px', padding: '1rem', backgroundColor: 'var(--glass-bg)', marginTop: '0.5rem' }}>
                        <canvas
                            ref={ownerSignatureCanvasRef}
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
                            onMouseDown={handleOwnerSignatureStart}
                            onMouseMove={handleOwnerSignatureMove}
                            onMouseUp={handleOwnerSignatureEnd}
                            onMouseLeave={handleOwnerSignatureEnd}
                            onTouchStart={handleOwnerSignatureStart}
                            onTouchMove={handleOwnerSignatureMove}
                            onTouchEnd={handleOwnerSignatureEnd}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                            <button
                                type="button"
                                onClick={clearOwnerSignature}
                                className="btn-secondary"
                                style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
                            >
                                Limpiar Firma
                            </button>
                            {hasOwnerSignature && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success-color)', fontSize: '0.85rem' }}>
                                    <i className="fi fi-ts-check-circle"></i> Firma capturada
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="form-group">
                    <label><i className="fi fi-ts-user-doctor"></i> Veterinario</label>
                    <FoxySelect
                        value={consentData.veterinarian_id}
                        onChange={(val) => {
                            const selectedVet = staffMembers.find(s => s.id === val);
                            setConsentData({
                                ...consentData,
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
                    />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-signature"></i> Firma del Veterinario</label>
                    <div style={{ border: '2px dashed var(--glass-border)', borderRadius: '8px', padding: '1rem', backgroundColor: 'var(--glass-bg)', marginTop: '0.5rem' }}>
                        <canvas
                            ref={vetSignatureCanvasRef}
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
                            onMouseDown={handleVetSignatureStart}
                            onMouseMove={handleVetSignatureMove}
                            onMouseUp={handleVetSignatureEnd}
                            onMouseLeave={handleVetSignatureEnd}
                            onTouchStart={handleVetSignatureStart}
                            onTouchMove={handleVetSignatureMove}
                            onTouchEnd={handleVetSignatureEnd}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                            <button
                                type="button"
                                onClick={clearVetSignature}
                                className="btn-secondary"
                                style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
                            >
                                Limpiar Firma
                            </button>
                            {hasVetSignature && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success-color)', fontSize: '0.85rem' }}>
                                    <i className="fi fi-ts-check-circle"></i> Firma capturada
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label><i className="fi fi-ts-note"></i> Notas</label>
                    <textarea
                        placeholder="Notas adicionales..."
                        value={consentData.notes}
                        onChange={(e) => setConsentData({ ...consentData, notes: e.target.value })}
                        rows="3"
                    ></textarea>
                </div>
            </div>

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

ConsentForm.displayName = 'ConsentForm';

export default ConsentForm;
