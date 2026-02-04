import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import FoxySelect from './ui/FoxySelect';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { insertWithTenant, updateWithTenant, supabase, getTenantQuery } from '../lib/supabaseClient';
import { logger } from '../lib/logger';
import './AddStaffModal.css';

const AddStaffModal = ({ isOpen, onClose, onSuccess, initialData = null, mode = 'add' }) => {
    const { tenantId } = useTenant();
    const defaultData = {
        name: '',
        role: 'Veterinario',
        specialty: '',
        cedula: '',
        license_number: '',
        license: '',
        email: '',
        password: '',
        confirm_password: '',
        status: 'Activo',
        photo_url: '',
        permissions: {
            agenda: true,
            facturacion: false,
            pacientes_dueños: true,
            staff_clinico: false,
            inventario: false,
            servicios: false,
            finanzas: false,
            cierre_caja: false
        }
    };

    const [formData, setFormData] = useState(defaultData);
    const [saving, setSaving] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Función para hashear contraseña (igual que en Login.jsx)
    const hashPassword = async (password) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    };

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setFormData({
                    ...initialData,
                    password: '', // No mostrar contraseña existente por seguridad
                    confirm_password: ''
                });
            } else {
                setFormData(defaultData);
            }
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        
        try {
            // Validar contraseña si estamos creando un nuevo staff
            if (mode === 'add') {
                if (!formData.password || formData.password.trim() === '') {
                    showError('Por favor, ingresa una contraseña para el miembro de staff.');
                    setSaving(false);
                    return;
                }

                if (formData.password.length < 8) {
                    showError('La contraseña debe tener al menos 8 caracteres.');
                    setSaving(false);
                    return;
                }

                if (formData.password !== formData.confirm_password) {
                    showError('Las contraseñas no coinciden. Por favor, verifica que ambas contraseñas sean iguales.');
                    setSaving(false);
                    return;
                }
            }

            // Validar email antes de guardar
            if (formData.email && formData.email.trim() !== '') {
                const emailQuery = getTenantQuery('staff', tenantId)
                    .select('id, email, name')
                    .eq('email', formData.email.trim())
                    .limit(1);

                // Si estamos editando, excluir el registro actual
                const { data: existingStaff, error: checkError } = mode === 'edit' && initialData?.id
                    ? await emailQuery.neq('id', initialData.id)
                    : await emailQuery;

                if (checkError) {
                    logger.error('Error verificando email:', checkError);
                } else if (existingStaff && existingStaff.length > 0) {
                    const existingMember = existingStaff[0];
                    showError(`El email "${formData.email}" ya está registrado para otro miembro de staff. Usa un email diferente.`);
                    setSaving(false);
                    return;
                }
            }

            // Hashear contraseña si se proporcionó una nueva
            let passwordHash = null;
            let passwordPlain = null;
            if (mode === 'add' && formData.password) {
                passwordHash = await hashPassword(formData.password);
                passwordPlain = formData.password; // Guardar en texto plano para mostrar en preferencias
            } else if (mode === 'edit' && formData.password && formData.password.trim() !== '') {
                // Si se está editando y se proporciona una nueva contraseña
                if (formData.password.length < 8) {
                    showError('La contraseña debe tener al menos 8 caracteres.');
                    setSaving(false);
                    return;
                }
                if (formData.password !== formData.confirm_password) {
                    alert('⚠️ Las contraseñas no coinciden.');
                    setSaving(false);
                    return;
                }
                passwordHash = await hashPassword(formData.password);
                passwordPlain = formData.password;
            }
            // Si es edición y no se proporciona contraseña, no se actualiza (mantiene la existente)

            // Preparar payload para Supabase
            const payload = {
                name: formData.name,
                role: formData.role,
                specialty: formData.specialty || null,
                cedula: formData.cedula?.trim() || null,
                license_number: formData.license_number?.trim() || null,
                license: formData.license?.trim() || null,
                email: formData.email.trim() || null,
                status: formData.status || 'Activo',
                photo_url: formData.photo_url || null,
                permissions: typeof formData.permissions === 'object' 
                    ? JSON.stringify(formData.permissions) 
                    : formData.permissions
            };

            // Agregar campos de contraseña si se proporcionaron
            if (passwordHash) {
                payload.password_hash = passwordHash;
                payload.password_plain = passwordPlain;
                payload.password_changed_at = new Date().toISOString();
                payload.password_reset_required = false;
            }

            if (mode === 'add') {
                const { data, error } = await insertWithTenant('staff', payload, tenantId);

                if (error) {
                    // Manejar error de email duplicado
                    if (error.message.includes('staff_email_tenant_unique') || error.message.includes('duplicate key')) {
                        showError(`El email "${formData.email}" ya está registrado en esta clínica. Usa un email diferente.`);
                        setSaving(false);
                        return;
                    }
                    
                    // Si falta la columna photo_url o permissions, intentar sin ellas
                    if (error.message.includes('photo_url') || error.message.includes('permissions') || error.message.includes('cedula') || error.message.includes('license')) {
                        logger.warn('Columnas faltantes, intentando guardar sin ellas...');
                        const fallbackPayload = {
                            name: payload.name,
                            role: payload.role,
                            specialty: payload.specialty,
                            email: payload.email,
                            status: payload.status
                        };
                        const { data: fallbackData, error: fallbackError } = await insertWithTenant('staff', fallbackPayload, tenantId);
                        
                        if (fallbackError) {
                            if (fallbackError.message.includes('staff_email_tenant_unique') || fallbackError.message.includes('duplicate key')) {
                                showError(`El email "${formData.email}" ya está registrado en esta clínica. Usa un email diferente.`);
                                setSaving(false);
                                return;
                            }
                            throw fallbackError;
                        }
                        
                        // Actualizar con photo_url y permissions si es posible
                        if (payload.photo_url || payload.permissions) {
                            const updatePayload = {};
                            if (payload.photo_url) updatePayload.photo_url = payload.photo_url;
                            if (payload.permissions) updatePayload.permissions = payload.permissions;
                            
                            await updateWithTenant('staff', fallbackData.id, updatePayload, tenantId);
                        }
                        
                        alert('⚠️ Staff guardado. Algunas columnas pueden faltar en la base de datos.\n\nEjecuta el script SQL para agregar photo_url y permissions si es necesario.');
                        onSuccess(fallbackData);
                        onClose();
                        return;
                    } else {
                        throw error;
                    }
                } else {
                    // Procesar datos recibidos
                    const processedData = {
                        ...data,
                        permissions: typeof data.permissions === 'string' 
                            ? JSON.parse(data.permissions) 
                            : data.permissions
                    };
                    onSuccess(processedData);
                    onClose();
                }
            } else {
                // Modo edición
                const { error } = await updateWithTenant('staff', initialData.id, payload, tenantId);

                if (error) {
                    // Manejar error de email duplicado
                    if (error.message.includes('staff_email_tenant_unique') || error.message.includes('duplicate key')) {
                        showError(`El email "${formData.email}" ya está registrado en esta clínica. Usa un email diferente.`);
                        setSaving(false);
                        return;
                    }
                    
                    // Si falta alguna columna, intentar actualizar solo las que existen
                    if (error.message.includes('photo_url') || error.message.includes('permissions') || error.message.includes('cedula') || error.message.includes('license')) {
                        const fallbackPayload = {
                            name: payload.name,
                            role: payload.role,
                            specialty: payload.specialty,
                            email: payload.email,
                            status: payload.status
                        };
                        await updateWithTenant('staff', initialData.id, fallbackPayload, tenantId);
                        
                        showSuccess('Cambios guardados.');
                    } else {
                        throw error;
                    }
                }
                
                onSuccess({ ...formData, id: initialData.id });
                onClose();
            }
        } catch (error) {
            logger.error('Error guardando staff:', error);
            
            // Mensaje de error más amigable
            if (error.message.includes('staff_email_tenant_unique') || error.message.includes('duplicate key')) {
                showError(`El email "${formData.email}" ya está registrado en esta clínica. Usa un email diferente.`);
            } else {
                showError('Error al guardar: ' + error.message);
            }
        } finally {
            setSaving(false);
        }
    };

    const handlePermissionChange = (perm) => {
        setFormData({
            ...formData,
            permissions: {
                ...formData.permissions,
                [perm]: !formData.permissions[perm]
            }
        });
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFormData({ ...formData, photo_url: reader.result });
            };
            reader.readAsDataURL(file);
        }
    };

    const getTitle = () => {
        if (mode === 'permissions') return '🔐 Gestionar Permisos';
        if (mode === 'edit') return <><i className='fi fi-ts-pencil-field'></i> Editar Perfil de Staff</>;
        return <><i className='fi fi-ts-user-nurse'></i> Agregar Miembro al Staff</>;
    };

    if (!isOpen) return null;

    const modalContent = (
        <div className="modal-overlay">
            <div className="modal-content staff-modal foxy-glass">
                <div className="modal-header">
                    <h2>{getTitle()}</h2>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <form id="staff-form" onSubmit={handleSubmit} className="staff-form">
                    {(mode === 'add' || mode === 'edit') && (
                        <>
                            <div className="staff-photo-section">
                                <div className="staff-photo-preview">
                                    {formData.photo_url ? (
                                        <img src={formData.photo_url} alt="Staff" />
                                    ) : (
                                        <div className="staff-initials">
                                            {formData.name ? formData.name.split(' ').map(n => n[0]).join('') : '?'}
                                        </div>
                                    )}
                                </div>
                                <label className="btn-upload-photo">
                                    <i className="fi fi-ts-camera"></i> Cambiar Foto
                                    <input type="file" hidden accept="image/*" onChange={handlePhotoChange} />
                                </label>
                            </div>

                            <div className="form-group">
                                <label><i className="fi fi-ts-user"></i> Nombre Completo</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Ej: Dr. Alejandro Soto"
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label><i className="fi fi-ts-id-badge"></i> Cédula</label>
                                    <input
                                        type="text"
                                        value={formData.cedula}
                                        onChange={(e) => setFormData({ ...formData, cedula: e.target.value })}
                                        placeholder="Número de cédula"
                                    />
                                </div>
                                <div className="form-group">
                                    <label><i className="fi fi-ts-certificate"></i> Código de colegiado</label>
                                    <input
                                        type="text"
                                        value={formData.license_number}
                                        onChange={(e) => setFormData({ ...formData, license_number: e.target.value })}
                                        placeholder="Código de colegiado"
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label><i className="fi fi-ts-user-nurse"></i> Rol</label>
                                    <FoxySelect
                                        value={formData.role}
                                        onChange={(val) => setFormData({ ...formData, role: val })}
                                        options={[
                                            { value: 'Veterinario', label: 'Veterinario' },
                                            { value: 'Veterinario / administrador', label: 'Veterinario / administrador' },
                                            { value: 'Asistente', label: 'Asistente' },
                                            { value: 'Recepcionista', label: 'Recepcionista' },
                                            { value: 'Administrador', label: 'Administrador' }
                                        ]}
                                        placeholder="Seleccionar rol"
                                    />
                                </div>
                                <div className="form-group">
                                    <label><i className="fi fi-ts-stethoscope"></i> Especialidad</label>
                                    <input
                                        type="text"
                                        value={formData.specialty}
                                        onChange={(e) => setFormData({ ...formData, specialty: e.target.value })}
                                        placeholder="Ej: Cirugía, Dermatología..."
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label><i className="fi fi-ts-envelope"></i> Usuario: Correo</label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder="staff@foxy.com"
                                />
                                <small style={{ color: 'var(--text-color)', opacity: 0.8, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                    Este correo se redacta aquí en Foxy al crear el staff y es el usuario con el que el miembro ingresa a la plataforma FOXY.
                                </small>
                            </div>

                            {(mode === 'add' || mode === 'edit') && (
                                <>
                                    <div className="form-group">
                                        <label><i className="fi fi-ts-lock"></i> {mode === 'add' ? 'Contraseña' : 'Nueva Contraseña (opcional)'}</label>
                                        <div className="password-input-wrapper">
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                required={mode === 'add'}
                                                value={formData.password}
                                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                                placeholder={mode === 'add' ? 'Mínimo 8 caracteres' : 'Dejar vacío para mantener la actual'}
                                                minLength={mode === 'add' ? 8 : 0}
                                            />
                                            <button
                                                type="button"
                                                className="btn-toggle-password"
                                                onClick={() => setShowPassword(!showPassword)}
                                                title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                            >
                                                {showPassword ? (
                                                    <i className="fi fi-ts-eye-crossed"></i>
                                                ) : (
                                                    <i className="fi fi-ts-eye"></i>
                                                )}
                                            </button>
                                        </div>
                                        <small>{mode === 'add' ? 'Contraseña para acceder a FOXY. El miembro puede cambiarla después en Preferencias si lo desea.' : 'Deja vacío si no deseas cambiar la contraseña'}</small>
                                    </div>

                                    {formData.password && (
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-lock"></i> Confirmar Contraseña</label>
                                            <div className="password-input-wrapper">
                                                <input
                                                    type={showConfirmPassword ? 'text' : 'password'}
                                                    required={mode === 'add' || formData.password.length > 0}
                                                    value={formData.confirm_password}
                                                    onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                                                    placeholder="Repite la contraseña"
                                                    minLength={formData.password.length > 0 ? 8 : 0}
                                                />
                                                <button
                                                    type="button"
                                                    className="btn-toggle-password"
                                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                    title={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                                >
                                                    {showConfirmPassword ? (
                                                        <i className="fi fi-ts-eye-crossed"></i>
                                                    ) : (
                                                        <i className="fi fi-ts-eye"></i>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}

                    {(mode === 'add' || mode === 'permissions') && (
                        <div className="permissions-section">
                            <h3><i className="fi fi-ts-shield-check"></i> {mode === 'permissions' ? 'Configurar Accesos' : 'Permisos Iniciales'}</h3>
                            <div className="permissions-grid">
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.agenda}
                                        onChange={() => handlePermissionChange('agenda')}
                                    />
                                    <span className="perm-label">Agenda</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.facturacion}
                                        onChange={() => handlePermissionChange('facturacion')}
                                    />
                                    <span className="perm-label">Facturación</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.pacientes_dueños}
                                        onChange={() => handlePermissionChange('pacientes_dueños')}
                                    />
                                    <span className="perm-label">Pacientes y Dueños</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.staff_clinico}
                                        onChange={() => handlePermissionChange('staff_clinico')}
                                    />
                                    <span className="perm-label">Staff Clínico</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.inventario}
                                        onChange={() => handlePermissionChange('inventario')}
                                    />
                                    <span className="perm-label">Inventario</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.servicios}
                                        onChange={() => handlePermissionChange('servicios')}
                                    />
                                    <span className="perm-label">Servicios</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.finanzas}
                                        onChange={() => handlePermissionChange('finanzas')}
                                    />
                                    <span className="perm-label">Finanzas</span>
                                </label>
                                <label className="perm-item foxy-glass">
                                    <input
                                        type="checkbox"
                                        checked={formData.permissions.cierre_caja}
                                        onChange={() => handlePermissionChange('cierre_caja')}
                                    />
                                    <span className="perm-label">Cierre de Caja</span>
                                </label>
                            </div>
                        </div>
                    )}
                </form>

                <div className="modal-footer">
                    <button type="button" className="btn-cancel" onClick={onClose}>Cancelar</button>
                    <button type="submit" form="staff-form" className="btn-save" disabled={saving}>
                        {saving ? 'Guardando...' : (mode === 'add' ? 'Crear Miembro' : 'Guardar Cambios')}
                    </button>
                </div>
            </div>
        </div>
    );

    // Renderizar el modal fuera del contenedor usando Portal
    return createPortal(modalContent, document.body);
};

export default AddStaffModal;
