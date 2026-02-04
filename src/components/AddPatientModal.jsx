import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabaseClient';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { getTenantQuery, insertWithTenant, updateWithTenant } from '../lib/supabaseClient';
import FoxySelect from './ui/FoxySelect';
import FoxyDatePicker from './ui/FoxyDatePicker';
import { logger } from '../lib/logger';
import './AddPatientModal.css';

const AddPatientModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { tenantId } = useTenant();
    const { showSuccess, showError } = useToast();
    const defaultData = {
        name: '',
        species: 'Perro',
        breed: '',
        chip_number: '',
        gender: '',
        birth_date: '',
        color: '',
        reproductive_status: '',
        owner_name: '',
        owner_id: '',
        owner_email: '',
        owner_phone: '',
        owner_address: '',
        owner_cedula: '',
        owner_province: '',
        status: 'Sano',
        photo_url: ''
    };

    const [formData, setFormData] = useState(defaultData);
    const [saving, setSaving] = useState(false);
    const [owners, setOwners] = useState([]);
    const [addAnotherPet, setAddAnotherPet] = useState(false);
    const [expedienteNumber, setExpedienteNumber] = useState('');
    const [loadingExpediente, setLoadingExpediente] = useState(false);

    const isEdit = !!(initialData && initialData.id);

    // Función helper para normalizar valores null/undefined a strings vacíos
    const normalizeValue = (value) => {
        if (value === null || value === undefined) return '';
        return String(value);
    };

    useEffect(() => {
        if (isOpen && tenantId) {
            fetchOwners();
            if (initialData) {
                // Si estamos editando, cargar datos del dueño si existe owner_id
                const loadOwnerData = async () => {
                    if (initialData.owner_id) {
                        const { data: ownerData } = await supabase
                            .from('owners')
                            .select('email, phone, address, cedula, province')
                            .eq('id', initialData.owner_id)
                            .single();
                        if (ownerData) {
                            setFormData({
                                ...defaultData,
                                name: normalizeValue(initialData.name),
                                species: normalizeValue(initialData.species) || 'Perro',
                                breed: normalizeValue(initialData.breed),
                                chip_number: normalizeValue(initialData.chip_number),
                                gender: normalizeValue(initialData.gender),
                                birth_date: normalizeValue(initialData.birth_date),
                                color: normalizeValue(initialData.color),
                                reproductive_status: normalizeValue(initialData.reproductive_status),
                                owner_name: normalizeValue(initialData.owner_name),
                                owner_id: normalizeValue(initialData.owner_id),
                                owner_email: normalizeValue(ownerData.email),
                                owner_phone: normalizeValue(ownerData.phone),
                                owner_address: normalizeValue(ownerData.address),
                                owner_cedula: normalizeValue(ownerData.cedula),
                                owner_province: normalizeValue(ownerData.province),
                                status: normalizeValue(initialData.status) || 'Sano',
                                photo_url: normalizeValue(initialData.photo_url)
                            });
                            return;
                        }
                    }
                    // Si no hay owner_id o no se encontró el dueño, normalizar initialData
                    setFormData({
                        ...defaultData,
                        name: normalizeValue(initialData.name),
                        species: normalizeValue(initialData.species) || 'Perro',
                        breed: normalizeValue(initialData.breed),
                        chip_number: normalizeValue(initialData.chip_number),
                        gender: normalizeValue(initialData.gender),
                        birth_date: normalizeValue(initialData.birth_date),
                        color: normalizeValue(initialData.color),
                        reproductive_status: normalizeValue(initialData.reproductive_status),
                        owner_name: normalizeValue(initialData.owner_name),
                        owner_id: normalizeValue(initialData.owner_id),
                        owner_email: '',
                        owner_phone: '',
                        owner_address: '',
                        owner_cedula: '',
                        owner_province: '',
                        status: normalizeValue(initialData.status) || 'Sano',
                        photo_url: normalizeValue(initialData.photo_url)
                    });
                };
                loadOwnerData();
            } else {
                setFormData(defaultData);
                setAddAnotherPet(false);
                setExpedienteNumber('');
            }
        }
    }, [isOpen, initialData]);

    const fetchOwners = async () => {
        if (!tenantId) return;
        // Optimizado: solo campos necesarios para el formulario
        const { data, error } = await getTenantQuery('owners', tenantId)
            .select('id, name, email, phone, address, cedula, province')
            .order('name', { ascending: true });
        if (data) setOwners(data);
        if (error) logger.error('Error fetching owners:', error.message);
    };

    const loadPatientByExpediente = async (expedienteNum) => {
        if (!expedienteNum || expedienteNum.trim() === '') {
            return;
        }

        setLoadingExpediente(true);
        try {
            if (!tenantId) {
                alert('No hay clínica seleccionada. Selecciona una clínica para buscar por expediente.');
                setLoadingExpediente(false);
                return;
            }
            // Buscar paciente por número de expediente (solo del tenant actual)
            const { data: patientData, error: patientError } = await getTenantQuery('patients', tenantId)
                .select('id, name, species, breed, chip_number, gender, birth_date, color, reproductive_status, owner_name, owner_id, status, photo_url, medical_record_number')
                .eq('medical_record_number', expedienteNum.trim())
                .single();

            if (patientError) {
                if (patientError.code === 'PGRST116') {
                    // No se encontró el paciente
                    showError('No se encontró un paciente con el número de expediente: ' + expedienteNum);
                    setExpedienteNumber('');
                    return;
                }
                throw patientError;
            }

            if (patientData) {
                // Cargar información del dueño si existe (solo del tenant actual) - Optimizado: solo campos necesarios
                let ownerData = null;
                if (patientData.owner_id) {
                    const { data: owner, error: ownerError } = await getTenantQuery('owners', tenantId)
                        .select('id, name, email, phone, address, cedula, province')
                        .eq('id', patientData.owner_id)
                        .single();
                    
                    if (!ownerError && owner) {
                        ownerData = owner;
                    }
                }

                // Cargar todos los datos del paciente en el formulario (normalizando valores)
                setFormData({
                    name: normalizeValue(patientData.name),
                    species: normalizeValue(patientData.species) || 'Perro',
                    breed: normalizeValue(patientData.breed),
                    chip_number: normalizeValue(patientData.chip_number),
                    gender: normalizeValue(patientData.gender),
                    birth_date: normalizeValue(patientData.birth_date),
                    color: normalizeValue(patientData.color),
                    reproductive_status: normalizeValue(patientData.reproductive_status),
                    owner_name: normalizeValue(ownerData?.name || patientData.owner_name),
                    owner_id: normalizeValue(patientData.owner_id),
                    owner_email: normalizeValue(ownerData?.email),
                    owner_phone: normalizeValue(ownerData?.phone),
                    owner_address: normalizeValue(ownerData?.address),
                    owner_cedula: normalizeValue(ownerData?.cedula),
                    owner_province: normalizeValue(ownerData?.province),
                    status: normalizeValue(patientData.status) || 'Sano',
                    photo_url: normalizeValue(patientData.photo_url)
                });

                // Si hay owner_id, activar el modo "agregar otra mascota"
                if (patientData.owner_id) {
                    setAddAnotherPet(true);
                }

                alert('✓ Información del paciente cargada correctamente desde el expediente: ' + expedienteNum);
            }
        } catch (error) {
            logger.error('Error cargando paciente por expediente:', error);
            showError('Error al cargar el paciente: ' + error.message);
        } finally {
            setLoadingExpediente(false);
        }
    };

    const handleExpedienteChange = (e) => {
        const value = e.target.value;
        setExpedienteNumber(value);
    };

    const handleExpedienteBlur = () => {
        if (expedienteNumber.trim()) {
            loadPatientByExpediente(expedienteNumber);
        }
    };

    const handleExpedienteKeyPress = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (expedienteNumber.trim()) {
                loadPatientByExpediente(expedienteNumber);
            }
        }
    };

    if (!isOpen || !tenantId) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!tenantId) {
            showError('No hay veterinaria seleccionada');
            return;
        }

        // Validación de campos obligatorios
        if (!formData.owner_name || !formData.owner_name.trim()) {
            showError('El nombre del dueño es obligatorio');
            return;
        }
        
        // Solo validar campos obligatorios si NO estamos usando un dueño existente (sin owner_id)
        // Si hay owner_id, significa que estamos agregando otra mascota a un dueño existente
        const isUsingExistingOwner = formData.owner_id && formData.owner_id.trim() !== '';
        
        if (!isUsingExistingOwner) {
            // Validar campos obligatorios solo cuando se crea un nuevo dueño
            if (!formData.owner_cedula || !formData.owner_cedula.trim()) {
                alert('El número de cédula es obligatorio');
                return;
            }
            if (!formData.owner_province || !formData.owner_province.trim()) {
                showError('La provincia es obligatoria');
                return;
            }
            if (!formData.owner_email || !formData.owner_email.trim()) {
                showError('El correo electrónico es obligatorio');
                return;
            }
            if (!formData.owner_phone || !formData.owner_phone.trim()) {
                alert('El número de teléfono es obligatorio');
                return;
            }
        }

        setSaving(true);
        let patientPayload = null; // Declarar fuera del try para acceso en catch
        try {
            // Resolver/crear dueño con información completa
            const ownerName = (formData.owner_name || '').trim();
            const ownerEmail = (formData.owner_email || '').trim();
            const ownerPhone = (formData.owner_phone || '').trim();
            const ownerAddress = (formData.owner_address || '').trim();
            const ownerCedula = (formData.owner_cedula || '').trim();
            let ownerProvince = (formData.owner_province || '').trim() || '1'; // Default a '1' si está vacío
            let ownerId = formData.owner_id || null;

            if (ownerName) {
                // Si no viene owner_id, intentamos encontrarlo por nombre exacto (solo del tenant actual)
                if (!ownerId) {
                    const existing = owners.find(o => (o.name || '').trim().toLowerCase() === ownerName.toLowerCase());
                    ownerId = existing?.id || null;
                }

                // Si existe, actualizamos sus datos (email, teléfono, dirección, cédula, provincia)
                if (ownerId) {
                    // Si el dueño existe pero no tiene provincia en el formulario, obtenerla de la BD o usar default
                    if (!ownerProvince || ownerProvince === '1') {
                        const existingOwner = owners.find(o => o.id === ownerId);
                        if (existingOwner && existingOwner.province) {
                            ownerProvince = existingOwner.province;
                        } else {
                            ownerProvince = ownerProvince || '1';
                        }
                    }
                    
                    const updateData = {
                        email: ownerEmail || null,
                        phone: ownerPhone || null,
                        address: ownerAddress || null,
                        cedula: ownerCedula || null,
                        province: ownerProvince
                    };
                    
                    const { error: updateErr } = await updateWithTenant('owners', ownerId, updateData, tenantId);
                    
                    if (updateErr) {
                        logger.error('Error actualizando dueño:', updateErr);
                        showError('Error al actualizar datos del dueño: ' + updateErr.message);
                        throw updateErr;
                    }
                } else {
                    // Si no existe, lo creamos con toda la información (con tenant_id)
                    // Asegurar que siempre haya una provincia (default '1' si está vacía)
                    const finalProvince = ownerProvince || '1';
                    const { data: newOwner, error: ownerErr } = await insertWithTenant('owners', {
                        name: ownerName,
                        email: ownerEmail || null,
                        phone: ownerPhone || null,
                        address: ownerAddress || null,
                        cedula: ownerCedula || null,
                        province: finalProvince
                    }, tenantId);
                    if (ownerErr) throw ownerErr;
                    ownerId = newOwner?.id || null;
                    
                    // Actualizar ownerProvince para usarlo después
                    ownerProvince = finalProvince;
                }
            }

            // Validar que el nombre de la mascota esté presente
            if (!formData.name || !formData.name.trim()) {
                alert('El nombre de la mascota es obligatorio');
                setSaving(false);
                return;
            }

            // Construir payload base
            const basePayload = {
                name: formData.name.trim(),
                species: formData.species || 'Perro',
                breed: formData.breed ? formData.breed.trim() : null,
                owner_name: ownerName.trim(), // mantenemos por compatibilidad UI/otros módulos
                owner_id: ownerId || null,
                status: formData.status || 'Sano',
                photo_url: formData.photo_url || null
            };

            // Agregar campos opcionales solo si tienen valor
            const chipNumber = (formData.chip_number || '').trim();
            
            // Formatear birth_date correctamente (debe ser YYYY-MM-DD para DATE en PostgreSQL)
            let formattedBirthDate = null;
            if (formData.birth_date && formData.birth_date.trim()) {
                const dateValue = formData.birth_date.trim();
                // Si viene en formato YYYY-MM (de input type="month"), agregar -01
                if (dateValue.match(/^\d{4}-\d{2}$/)) {
                    formattedBirthDate = `${dateValue}-01`;
                } else if (dateValue.match(/^\d{4}-\d{2}-\d{2}$/)) {
                    // Ya está en formato completo
                    formattedBirthDate = dateValue;
                }
            }
            
            patientPayload = {
                ...basePayload,
                ...(chipNumber && { chip_number: chipNumber }),
                ...(formData.gender && formData.gender.trim() && { gender: formData.gender }),
                ...(formattedBirthDate && { birth_date: formattedBirthDate }),
                ...(formData.color && formData.color.trim() && { color: formData.color.trim() }),
                ...(formData.reproductive_status && formData.reproductive_status.trim() && { reproductive_status: formData.reproductive_status })
            };

            if (isEdit) {
                const { data, error } = await updateWithTenant('patients', initialData.id, patientPayload, tenantId);
                if (error) {
                    logger.error('Error actualizando paciente:', error);
                    logger.error('Payload:', patientPayload);
                    throw error;
                }
            } else {
                const { data, error } = await insertWithTenant('patients', patientPayload, tenantId);
                if (error) {
                    logger.error('Error insertando paciente:', error);
                    logger.error('Payload:', patientPayload);
                    logger.error('Tenant ID:', tenantId);
                    throw error;
                }
            }

            onSuccess();
            
            // Si se marcó "agregar otra mascota", mantenemos los datos del dueño y limpiamos solo los de la mascota
            if (addAnotherPet && !isEdit) {
                setFormData({
                    ...defaultData,
                    owner_name: ownerName,
                    owner_id: ownerId,
                    owner_email: ownerEmail,
                    owner_phone: ownerPhone,
                    owner_address: ownerAddress,
                    owner_cedula: ownerCedula,
                    owner_province: ownerProvince
                });
                setAddAnotherPet(false);
            } else {
                onClose();
                setFormData(defaultData);
            }
        } catch (error) {
            logger.error('Error al guardar paciente:', error);
            if (patientPayload) {
                logger.error('Payload enviado:', patientPayload);
            }
            
            // Manejar error específico del trigger de número de expediente
            if (error.message?.includes('invalid input syntax for type integer') && error.message?.includes('000-')) {
                alert('⚠️ Error al generar número de expediente.\n\nEl sistema está intentando generar un número de expediente automáticamente, pero hay un problema con el formato.\n\nPor favor, asegúrate de que:\n1. El dueño tenga una provincia asignada\n2. No haya números de expediente con formato incorrecto en la base de datos\n\nSi el problema persiste, contacta al administrador del sistema.');
                setSaving(false);
                return;
            }
            
            if (error.message?.includes("photo_url")) {
                alert('⚠️ Error de Base de Datos: Falta la columna "photo_url".\n\nPara solucionarlo, ve a tu SQL Editor en Supabase y ejecuta:\n\nALTER TABLE patients ADD COLUMN photo_url TEXT;');
            } else if (error.message?.includes("chip_number")) {
                // Si falta la columna chip_number, intentar guardar sin ella
                logger.warn('Columna chip_number no existe, guardando sin chip...');
                try {
                    if (isEdit) {
                        const { error: retryErr } = await updateWithTenant('patients', initialData.id, basePayload, tenantId);
                        if (retryErr) throw retryErr;
                    } else {
                        const { error: retryErr } = await insertWithTenant('patients', basePayload, tenantId);
                        if (retryErr) throw retryErr;
                    }
                    alert('⚠️ Paciente guardado sin número de chip.\n\nPara habilitar el campo de chip, ejecuta en Supabase SQL Editor el script:\n\nsupabase_patients_chip_schema.sql\n\nVer archivo INSTRUCCIONES_CHIP_NUMBER.md para más detalles.');
                    onSuccess();
                    if (addAnotherPet && !isEdit) {
                        setFormData({
                            ...defaultData,
                            owner_name: ownerName,
                            owner_id: ownerId,
                            owner_email: ownerEmail,
                            owner_phone: ownerPhone,
                            owner_address: ownerAddress,
                            owner_cedula: ownerCedula,
                            owner_province: ownerProvince
                        });
                        setAddAnotherPet(false);
                    } else {
                        onClose();
                        setFormData(defaultData);
                    }
                } catch (retryError) {
                    logger.error('Error al reintentar guardar:', retryError);
                    alert('⚠️ Error de Base de Datos: Falta la columna "chip_number".\n\nPara solucionarlo, ve a tu SQL Editor en Supabase y ejecuta el script:\n\nsupabase_patients_chip_schema.sql\n\nVer archivo INSTRUCCIONES_CHIP_NUMBER.md para más detalles.');
                }
            } else {
                // Mostrar mensaje de error más detallado
                const errorMessage = error.message || error.toString() || 'Error desconocido al guardar';
                const errorDetails = error.details || error.hint || '';
                const fullMessage = errorDetails 
                    ? `${errorMessage}\n\nDetalles: ${errorDetails}`
                    : errorMessage;
                showError('Error al guardar. Verifica los campos obligatorios y vuelve a intentar.');
            }
        } finally {
            setSaving(false);
        }
    };

    const modalContent = (
        <div className="modal-overlay">
            <div className="modal-content foxy-glass patient-modal-content">
                <div className="modal-header">
                    <h2>{isEdit ? <><i className='fi fi-ts-pencil-field'></i> Editar Paciente</> : <><i className='fi fi-ts-paw'></i> Registrar Nuevo Paciente</>}</h2>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <form id="patient-form" onSubmit={handleSubmit} className="patient-form">
                    <div className="form-horizontal-layout">
                        {/* Columna Izquierda: Información de la Mascota */}
                        <div className="form-section form-section-left">
                            <h3><i className="fi fi-ts-paw"></i> Información de la Mascota</h3>
                            
                            <div className="photo-upload-container-inline">
                                <div className="photo-preview foxy-glass">
                                    {formData.photo_url ? (
                                        <img src={formData.photo_url} alt="Mascota" loading="lazy" />
                                    ) : (
                                        <div className="photo-placeholder">
                                            {formData.species === 'Gato' ? <i className="fi fi-ts-cat"></i> : <i className="fi fi-ts-dog"></i>}
                                        </div>
                                    )}
                                </div>
                                <label className="btn-upload-photo">
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="20"
                                        height="20"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="white"
                                        strokeWidth="0.75"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        style={{ marginRight: '0.5rem' }}
                                    >
                                        <path d="M15 8h.01" />
                                        <path d="M12 3c7.2 0 9 1.8 9 9s-1.8 9 -9 9s-9 -1.8 -9 -9s1.8 -9 9 -9z" />
                                        <path d="M3.5 15.5l4.5 -4.5c.928 -.893 2.072 -.893 3 0l5 5" />
                                        <path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l2.5 2.5" />
                                    </svg>
                                    <span>Subir Foto</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        hidden
                                        onChange={(e) => {
                                            const file = e.target.files[0];
                                            if (file) {
                                                const reader = new FileReader();
                                                reader.onloadend = () => {
                                                    setFormData({ ...formData, photo_url: reader.result });
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                        }}
                                    />
                                </label>
                            </div>

                            <div className="form-group">
                                <label><i className="fi fi-ts-paw"></i> Nombre de la Mascota</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name || ''}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Ej: Max, Luna..."
                                    />
                            </div>
                            {!isEdit && (
                                <>
                                    <div className="form-group add-another-pet-inline">
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', margin: 0 }}>
                                            <input
                                                type="checkbox"
                                                checked={addAnotherPet}
                                                onChange={(e) => setAddAnotherPet(e.target.checked)}
                                            />
                                            <span style={{ color: 'var(--primary-color)', fontSize: '0.9rem' }}>Agregar mascota a dueño existente</span>
                                        </label>
                                    </div>
                                    <div className="form-group expediente-import">
                                        <label><i className="fi fi-ts-file-medical"></i> Importar desde Número de Expediente</label>
                                        <input
                                            type="text"
                                            value={expedienteNumber}
                                            onChange={handleExpedienteChange}
                                            onBlur={handleExpedienteBlur}
                                            onKeyPress={handleExpedienteKeyPress}
                                            placeholder="Ej: EXP-7-0000-0001"
                                            disabled={loadingExpediente}
                                        />
                                        {loadingExpediente && (
                                            <small style={{ display: 'block', marginTop: '0.25rem', opacity: 0.7 }}>
                                                <i className="fi fi-ts-spinner"></i> Cargando información del expediente...
                                            </small>
                                        )}
                                        <small style={{ display: 'block', marginTop: '0.25rem', opacity: 0.7 }}>
                                            Ingresa el número de expediente de otra veterinaria para cargar automáticamente la información del paciente
                                        </small>
                                    </div>
                                </>
                            )}
                            <div className="form-row">
                                <div className="form-group">
                                    <label><i className="fi fi-ts-list-check"></i> Especie</label>
                                    <FoxySelect
                                        value={formData.species || 'Perro'}
                                        onChange={(val) => setFormData({ ...formData, species: val })}
                                        options={[
                                            { value: 'Perro', label: 'Perro' },
                                            { value: 'Gato', label: 'Gato' },
                                            { value: 'Otro', label: 'Otro' }
                                        ]}
                                        placeholder="Seleccionar especie"
                                    />
                                </div>
                                <div className="form-group">
                                    <label><i className="fi fi-ts-dog"></i> Raza</label>
                                    <input
                                        type="text"
                                        value={formData.breed || ''}
                                        onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
                                        placeholder="Ej: Golden Terrier..."
                                    />
                                </div>
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-signal-alt"></i> Número de Chip Rastreador</label>
                                <input
                                    type="text"
                                    value={formData.chip_number || ''}
                                    onChange={(e) => setFormData({ ...formData, chip_number: e.target.value })}
                                    placeholder="Ej: 123456789012345"
                                />
                                <small>Número de identificación del chip (opcional)</small>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label><i className="fi fi-ts-user"></i> Sexo</label>
                                    <FoxySelect
                                        value={formData.gender}
                                        onChange={(val) => setFormData({ ...formData, gender: val })}
                                        options={[
                                            { value: '', label: 'Seleccionar...' },
                                            { value: 'Macho', label: 'Macho' },
                                            { value: 'Hembra', label: 'Hembra' },
                                            { value: 'Desconocido', label: 'Desconocido' }
                                        ]}
                                        placeholder="Seleccionar sexo"
                                    />
                                </div>
                                <div className="form-group">
                                    <label><i className="fi fi-ts-calendar"></i> Fecha de Nacimiento</label>
                                    <FoxyDatePicker
                                        label="Fecha de Nacimiento"
                                        value={formData.birth_date || ''}
                                        onChange={(val) => setFormData({ ...formData, birth_date: val || '' })}
                                        maxDate={new Date().toISOString().split('T')[0]}
                                    />
                                    <small>Opcional - Se calculará la edad automáticamente</small>
                                </div>
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-palette"></i> Color / Señas Particulares</label>
                                <input
                                    type="text"
                                    value={formData.color}
                                    onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                                    placeholder="Ej: Negro con manchas blancas, cicatriz en pata izquierda..."
                                />
                                <small>Color del pelaje y señas particulares (opcional)</small>
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-heart"></i> Estado Reproductivo</label>
                                <FoxySelect
                                    value={formData.reproductive_status || ''}
                                    onChange={(val) => setFormData({ ...formData, reproductive_status: val })}
                                    options={[
                                        { value: '', label: 'Seleccionar...' },
                                        { value: 'Entero', label: 'Entero' },
                                        { value: 'Castrado', label: 'Castrado' },
                                        { value: 'Esterilizado', label: 'Esterilizado' },
                                        { value: 'Desconocido', label: 'Desconocido' }
                                    ]}
                                    placeholder="Seleccionar estado reproductivo"
                                />
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-heart-pulse"></i> Estado de Salud</label>
                                <FoxySelect
                                    value={formData.status || 'Sano'}
                                    onChange={(val) => setFormData({ ...formData, status: val })}
                                    options={[
                                        { value: 'Sano', label: 'Sano' },
                                        { value: 'En Tratamiento', label: 'En Tratamiento' },
                                        { value: 'Crónico', label: 'Crónico' }
                                    ]}
                                    placeholder="Seleccionar estado"
                                />
                            </div>
                        </div>

                        {/* Columna Derecha: Información del Dueño */}
                        <div className="form-section form-section-right">
                            <h3><i className="fi fi-ts-user"></i> Información del Dueño (Cliente)</h3>
                            <div className="form-group">
                                <label><i className="fi fi-ts-user"></i> Nombre Completo del Dueño <span style={{ color: 'var(--primary-color)' }}>*</span></label>
                                {addAnotherPet ? (
                                    <FoxySelect
                                        value={formData.owner_id || ''}
                                        onChange={(val) => {
                                            const selectedOwner = owners.find(o => o.id === val);
                                            if (selectedOwner) {
                                                setFormData({
                                                    ...formData,
                                                    owner_id: val,
                                                    owner_name: selectedOwner.name,
                                                    owner_email: selectedOwner.email || '',
                                                    owner_phone: selectedOwner.phone || '',
                                                    owner_address: selectedOwner.address || '',
                                                    owner_cedula: selectedOwner.cedula || '',
                                                    owner_province: selectedOwner.province || ''
                                                });
                                            }
                                        }}
                                        options={owners.map(owner => ({
                                            value: owner.id,
                                            label: owner.name
                                        }))}
                                        placeholder="Seleccionar dueño existente"
                                    />
                                ) : (
                                    <input
                                        type="text"
                                        required
                                        value={formData.owner_name || ''}
                                        onChange={(e) => setFormData({ ...formData, owner_name: e.target.value, owner_id: '' })}
                                        placeholder="Nombre completo del responsable"
                                    />
                                )}
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label><i className="fi fi-ts-id-card"></i> Número de Cédula</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.owner_cedula}
                                        onChange={(e) => setFormData({ ...formData, owner_cedula: e.target.value })}
                                        placeholder="Ej: 1-1234-1234"
                                    />
                                    <small>Datos demográficos</small>
                                </div>
                                <div className="form-group">
                                    <label><i className="fi fi-ts-map-marker"></i> Provincia de Residencia</label>
                                    <FoxySelect
                                        value={formData.owner_province || ''}
                                        onChange={(val) => setFormData({ ...formData, owner_province: val || '' })}
                                        required
                                        options={[
                                            { value: '', label: 'Seleccionar...' },
                                            { value: '1', label: '1. SAN JOSÉ' },
                                            { value: '2', label: '2. ALAJUELA' },
                                            { value: '3', label: '3. CARTAGO' },
                                            { value: '4', label: '4. HEREDIA' },
                                            { value: '5', label: '5. GUANACASTE' },
                                            { value: '6', label: '6. PUNTARENAS' },
                                            { value: '7', label: '7. LIMÓN' }
                                        ]}
                                        placeholder="Seleccionar provincia"
                                    />
                                    <small>Determina el formato del número de expediente</small>
                                </div>
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-envelope"></i> Correo Electrónico <span style={{ color: 'var(--primary-color)' }}>*</span></label>
                                <input
                                    type="email"
                                    required
                                    value={formData.owner_email || ''}
                                    onChange={(e) => setFormData({ ...formData, owner_email: e.target.value })}
                                    placeholder="ejemplo@correo.com"
                                />
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-phone"></i> Número de Teléfono <span style={{ color: 'var(--primary-color)' }}>*</span></label>
                                <input
                                    type="tel"
                                    required
                                    value={formData.owner_phone}
                                    onChange={(e) => setFormData({ ...formData, owner_phone: e.target.value })}
                                    placeholder="Ej: +506 8888-8888"
                                />
                            </div>
                            <div className="form-group">
                                <label><i className="fi fi-ts-map-marker"></i> Dirección</label>
                                <textarea
                                    value={formData.owner_address || ''}
                                    onChange={(e) => setFormData({ ...formData, owner_address: e.target.value })}
                                    placeholder="Dirección completa del dueño"
                                    rows="3"
                                />
                            </div>
                            
                            {/* Botones movidos aquí desde el footer */}
                            <div className="modal-footer-inline">
                                <button type="submit" form="patient-form" className="btn-save" disabled={saving}>
                                    <i className="fi fi-ts-disk"></i> {saving ? 'Guardando...' : 'Guardar'}
                                </button>
                                <button type="button" className="btn-cancel" onClick={onClose}>
                                    <i className="fi fi-ts-cross"></i> Cancelar
                                </button>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );

    // Renderizar el modal fuera del contenedor usando Portal
    return createPortal(modalContent, document.body);
};

export default AddPatientModal;
