import React, { useState } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { supabase } from '../lib/supabaseClient';
import { sendEmail } from '../lib/emailService';
import SMTPConfigForm from './SMTPConfigForm';
import { logger } from '../lib/logger';
import './Login.css';

const Login = ({ onLogin }) => {
    const { changeTenant, createTenant } = useTenant();
    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [resettingPassword, setResettingPassword] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showCreateAccount, setShowCreateAccount] = useState(false);
    const [creatingAccount, setCreatingAccount] = useState(false);
    const [showManualConfigModal, setShowManualConfigModal] = useState(false);
    const [newAccountData, setNewAccountData] = useState({
        name: '',
        business_name: '',
        login_email: '',
        password: '',
        confirm_password: '',
        email: '',
        phone: '',
        address: '',
        province: '',
        tax_id: ''
    });
    const [showCreatePassword, setShowCreatePassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Función para hashear contraseña (debe ser la misma que se usa al crear)
    const hashPassword = async (password) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    };

    // Función para crear nueva cuenta
    const handleCreateAccount = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        logger.debug('Iniciando creación de cuenta...', newAccountData);

        // Validaciones
        if (!newAccountData.name || !newAccountData.login_email || !newAccountData.password) {
            setError('Por favor, completa los campos obligatorios: Nombre de la veterinaria, Email de acceso y Contraseña');
            return;
        }

        if (!newAccountData.province) {
            setError('Por favor, selecciona una provincia. Este campo es obligatorio.');
            return;
        }

        if (newAccountData.password !== newAccountData.confirm_password) {
            setError('Las contraseñas no coinciden');
            return;
        }

        if (newAccountData.password.length < 8) {
            setError('La contraseña debe tener al menos 8 caracteres');
            return;
        }

        setCreatingAccount(true);

        try {
            // Verificar si el email ya existe
            const { data: existingTenants, error: checkError } = await supabase
                .from('tenants')
                .select('id')
                .eq('login_email', newAccountData.login_email);

            if (checkError) {
                logger.error('Error verificando email:', checkError);
                throw checkError;
            }

            if (existingTenants && existingTenants.length > 0) {
                setError('Este email ya está registrado. Por favor, usa otro email o inicia sesión.');
                setCreatingAccount(false);
                return;
            }

            // Hashear la contraseña
            const passwordHash = await hashPassword(newAccountData.password);
            logger.debug('Contraseña hasheada correctamente');

            // Crear el tenant
            const { data, error: createError } = await createTenant({
                name: newAccountData.name,
                business_name: newAccountData.business_name || newAccountData.name,
                login_email: newAccountData.login_email,
                password_hash: passwordHash,
                password_plain: newAccountData.password, // Guardar también en texto plano
                password_changed_at: new Date().toISOString(),
                email: newAccountData.email || null,
                phone: newAccountData.phone || null,
                address: newAccountData.address || null,
                province: newAccountData.province, // Ahora es obligatorio
                tax_id: newAccountData.tax_id || null,
                settings: {
                    enabled_services: {
                        appointments: true,
                        patients: true,
                        staff: true,
                        inventory: true,
                        services: true,
                        billing: true,
                        reports: true,
                        cash_closing: true
                    },
                    setup_completed: false
                },
                is_active: true
            });

            if (createError) {
                logger.error('Error creando tenant:', createError);
                throw createError;
            }

            logger.debug('Tenant creado exitosamente:', data);

            setSuccess(`✅ ¡Cuenta creada exitosamente!\n\n` +
                      `Tu veterinaria "${newAccountData.name}" ha sido registrada.\n\n` +
                      `Email de acceso: ${newAccountData.login_email}\n` +
                      `Provincia: ${newAccountData.province}\n\n` +
                      `Ya puedes iniciar sesión con tus credenciales.`);

            // Limpiar formulario
            setNewAccountData({
                name: '',
                business_name: '',
                login_email: '',
                password: '',
                confirm_password: '',
                email: '',
                phone: '',
                address: '',
                province: '',
                tax_id: ''
            });

            // Cerrar modal después de 5 segundos para que el usuario pueda leer el mensaje
            setTimeout(() => {
                setShowCreateAccount(false);
                setSuccess('');
            }, 5000);

        } catch (err) {
            logger.error('Error creando cuenta:', err);
            logger.error('Detalles del error:', {
                message: err.message,
                details: err.details,
                hint: err.hint,
                code: err.code
            });
            setError('Error al crear la cuenta: ' + (err.message || 'Por favor, intenta nuevamente. Si el problema persiste, contacta a Soporte Dinámico.'));
        } finally {
            setCreatingAccount(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            if (!formData.email || !formData.password) {
                setError('Por favor, completa todos los campos');
                setLoading(false);
                return;
            }

            // Hashear la contraseña ingresada
            const passwordHash = await hashPassword(formData.password);
            logger.debug('Hash generado para login:', passwordHash);

            // Primero intentar buscar como tenant (login_email)
            const { data: tenants, error: emailError } = await supabase
                .from('tenants')
                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, password_hash, password_reset_required, is_active, settings, created_at, updated_at')
                .eq('login_email', formData.email);

            if (emailError) {
                logger.error('Error buscando tenant por email:', emailError);
                setError('Error al buscar cuenta. Por favor, intenta nuevamente.');
                setLoading(false);
                return;
            }

            let tenant = null;
            let isStaffLogin = false;

            // Si se encontró un tenant con ese email
            if (tenants && tenants.length > 0) {
                tenant = tenants.find(t => t.is_active === true);
                
                if (tenant) {
                    // Verificar contraseña del tenant
                    if (tenant.password_hash && tenant.password_hash === passwordHash) {
                        // Login exitoso como tenant
                        if (tenant.password_reset_required) {
                            setError('Debes cambiar tu contraseña temporal. Revisa tu correo electrónico para obtener la nueva contraseña y cámbiala en Preferencias.');
                            setLoading(false);
                            return;
                        }

                        // Actualizar last_login_at
                        await supabase
                            .from('tenants')
                            .update({ last_login_at: new Date().toISOString() })
                            .eq('id', tenant.id);

                        // Establecer el tenant actual
                        if (changeTenant) {
                            changeTenant(tenant);
                        } else {
                            localStorage.setItem('currentTenantId', tenant.id);
                            localStorage.setItem('isLoggedIn', 'true');
                            window.location.reload();
                            return;
                        }
                        
                        localStorage.setItem('isLoggedIn', 'true');
                        localStorage.setItem('current_staff_id', null); // Limpiar staff si había uno
                        localStorage.setItem('user_name', tenant.name);
                        localStorage.setItem('user_email', tenant.login_email);

                        logger.debug('Login exitoso como tenant:', tenant.name);

                        if (onLogin) {
                            onLogin();
                        }

                        setFormData({ email: '', password: '' });
                        return;
                    }
                }
            }

            // Si no es login de tenant, buscar como staff
            const { data: staffMembers, error: staffError } = await supabase
                .from('staff')
                .select('id, name, email, password_hash, password_reset_required, tenant_id, status')
                .eq('email', formData.email)
                .eq('status', 'Activo');

            if (staffError) {
                logger.error('Error buscando staff por email:', staffError);
            }

            if (staffMembers && staffMembers.length > 0) {
                const staff = staffMembers.find(s => s.password_hash && s.password_hash === passwordHash);

                if (staff) {
                    // Verificar si la contraseña requiere cambio
                    if (staff.password_reset_required) {
                        setError('Debes cambiar tu contraseña temporal. Contacta al administrador.');
                        setLoading(false);
                        return;
                    }

                    // Obtener el tenant del staff
                    const { data: staffTenant, error: tenantError } = await supabase
                        .from('tenants')
                        .select('*')
                        .eq('id', staff.tenant_id)
                        .eq('is_active', true)
                        .single();

                    if (tenantError || !staffTenant) {
                        setError('No se pudo encontrar la clínica asociada a tu cuenta. Contacta al administrador.');
                        setLoading(false);
                        return;
                    }

                    // Establecer el tenant y staff actual
                    if (changeTenant) {
                        changeTenant(staffTenant);
                    } else {
                        localStorage.setItem('currentTenantId', staffTenant.id);
                        localStorage.setItem('isLoggedIn', 'true');
                    }

                    localStorage.setItem('current_staff_id', staff.id);
                    localStorage.setItem('user_name', staff.name);
                    localStorage.setItem('user_email', staff.email);
                    localStorage.setItem('isLoggedIn', 'true');

                    logger.debug('Login exitoso como staff:', staff.name, 'en clínica:', staffTenant.name);

                    if (onLogin) {
                        onLogin();
                    }

                    setFormData({ email: '', password: '' });
                    return;
                }
            }

            // Si llegamos aquí, las credenciales son incorrectas
            setError('Email o contraseña incorrectos');
            setLoading(false);
        } catch (err) {
            logger.error('Error en login:', err);
            logger.error('Detalles del error:', {
                message: err.message,
                stack: err.stack,
                name: err.name
            });
            setError('Error al iniciar sesión. Por favor, intenta nuevamente. Si el problema persiste, contacta a Soporte Dinámico.');
        } finally {
            setLoading(false);
        }
    };

    // Función para generar contraseña provisional
    const generateTemporaryPassword = () => {
        const length = 12;
        const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
        let password = '';
        for (let i = 0; i < length; i++) {
            password += charset.charAt(Math.floor(Math.random() * charset.length));
        }
        return password;
    };

    // Función para enviar correo de recuperación
    const sendPasswordResetEmail = async (tenant, temporaryPassword) => {
        try {
            // Construir el contenido del email en HTML
            const emailBody = `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
                    <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <div style="text-align: center; margin-bottom: 30px;">
                            <h1 style="color: #2c6e91; margin: 0;">FOXY VMS</h1>
                        </div>
                        <h2 style="color: #2c6e91; border-bottom: 2px solid #ff6f00; padding-bottom: 10px;">Recuperación de Contraseña</h2>
                        <div style="color: #333; line-height: 1.8; margin: 20px 0;">
                            <p>Hola,</p>
                            <p>Has solicitado restablecer tu contraseña para acceder a <strong>${tenant.name}</strong> en FOXY VMS.</p>
                            <p>Se ha generado una <strong>contraseña provisional</strong> que debes cambiar en tu próximo inicio de sesión.</p>
                            <div style="background: linear-gradient(135deg, #2c6e91, #1a4d6a); color: white; padding: 20px; border-radius: 10px; text-align: center; margin: 30px 0;">
                                <p style="margin: 0 0 10px; font-size: 0.9em; opacity: 0.9;">TU CONTRASEÑA PROVISIONAL</p>
                                <p style="margin: 0; font-size: 1.5em; font-weight: bold; font-family: monospace; letter-spacing: 2px;">${temporaryPassword}</p>
                            </div>
                            <p style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px;">
                                <strong>⚠️ Importante:</strong> Esta contraseña es temporal. Debes cambiarla inmediatamente después de iniciar sesión en la sección de <strong>Preferencias</strong>.
                            </p>
                            <p>Si no solicitaste este cambio, por favor contacta a Soporte Dinámico inmediatamente.</p>
                        </div>
                        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                        <p style="color: #666; font-size: 0.85em; text-align: center; margin: 0;">
                            Este es un mensaje automático de Foxy VMS<br>
                            Fecha: ${formatDateTimeDDMMYYYY(new Date())}
                        </p>
                    </div>
                </div>
            `;

            // Enviar por configuración SMTP (backend vía /api/send-email, Vite proxy a 127.0.0.1:3001)
            try {
                const result = await sendEmail({
                    tenant_id: tenant.id,
                    to_email: tenant.email || tenant.login_email,
                    subject: 'Recuperación de Contraseña - FOXY VMS',
                    html: emailBody,
                    email_type: 'custom'
                });
                if (result.success) return true;
            } catch (err) {
                logger.warn('Envío por SMTP no disponible, usando fallback:', err);
            }

            // Fallback: guardar en tenant_notifications si existe
            try {
                const { error: dbError } = await supabase
                    .from('tenant_notifications')
                    .insert([{
                        tenant_id: tenant.id,
                        type: 'password_reset',
                        subject: 'Recuperación de Contraseña - FOXY VMS',
                        message: emailBody,
                        send_date: new Date().toISOString().split('T')[0],
                        status: 'pending'
                    }]);

                if (!dbError) {
                    return true;
                }
            } catch (err) {
                logger.warn('Tabla tenant_notifications no disponible:', err);
            }

            // Último fallback: mailto
            const emailSubject = encodeURIComponent('Recuperación de Contraseña - FOXY VMS');
            const emailBodyText = encodeURIComponent(
                `Recuperación de Contraseña\n\n` +
                `Tu contraseña provisional es: ${temporaryPassword}\n\n` +
                `IMPORTANTE: Esta contraseña es temporal. Debes cambiarla en Preferencias después de iniciar sesión.`
            );
            window.location.href = `mailto:${tenant.email || tenant.login_email}?subject=${emailSubject}&body=${emailBodyText}`;
            
            return false;
        } catch (error) {
            logger.error('Error enviando correo:', error);
            return false;
        }
    };

    // Manejar recuperación de contraseña
    const handleForgotPassword = async () => {
        if (!formData.email) {
            setError('Por favor, ingresa tu email de acceso');
            return;
        }

        setError('');
        setSuccess('');
        setResettingPassword(true);

        try {
            // Buscar tenant por login_email
            const { data: tenant, error: tenantError } = await supabase
                .from('tenants')
                .select('id, name, email, login_email')
                .eq('login_email', formData.email)
                .eq('is_active', true)
                .single();

            if (tenantError || !tenant) {
                setError('No se encontró una cuenta activa con ese email');
                setResettingPassword(false);
                return;
            }

            // Verificar que tenga email de contacto
            if (!tenant.email && !tenant.login_email) {
                setError('Esta cuenta no tiene un correo electrónico registrado. Contacta a Soporte Dinámico.');
                setResettingPassword(false);
                return;
            }

            // Generar contraseña provisional
            const temporaryPassword = generateTemporaryPassword();
            const passwordHash = await hashPassword(temporaryPassword);

            // Actualizar contraseña en la base de datos
            const { error: updateError } = await supabase
                .from('tenants')
                .update({
                    password_hash: passwordHash,
                    password_changed_at: new Date().toISOString(),
                    password_reset_required: true
                })
                .eq('id', tenant.id);

            if (updateError) {
                throw updateError;
            }

            // Enviar correo
            const emailSent = await sendPasswordResetEmail(tenant, temporaryPassword);

            if (emailSent) {
                setSuccess('✅ Contraseña provisional generada y enviada a tu correo electrónico. Revisa tu bandeja de entrada.');
            } else {
                setSuccess(`✅ Contraseña provisional generada: ${temporaryPassword}\n\n⚠️ No se pudo enviar el correo automáticamente. Se abrirá tu cliente de correo. Guarda esta contraseña de forma segura.`);
            }

            // Limpiar campo de contraseña
            setFormData({ ...formData, password: '' });
        } catch (err) {
            logger.error('Error en recuperación de contraseña:', err);
            setError('Error al procesar la solicitud. Por favor, intenta nuevamente o contacta a Soporte Dinámico.');
        } finally {
            setResettingPassword(false);
        }
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <div className="login-header">
                    <img src="/logo.png" alt="FOXY VMS" className="login-logo" loading="lazy" />
                    <h1>Iniciar sesión</h1>
                    <p>Correo y contraseña. Para enviar correos, configura SMTP en Selección Manual o en Preferencias.</p>
                </div>

                <div className="login-form login-sso-section">
                    <p className="login-manual-hint">¿Quieres configurar el envío de correos (SMTP)?</p>
                    <button type="button" className="btn-seleccion-manual" onClick={() => setShowManualConfigModal(true)}>
                        Selección Manual
                    </button>
                </div>

                <div className="login-divider"><span>o</span></div>

                <form onSubmit={handleSubmit} className="login-form">
                    {error && (
                        <div className="login-error">
                            <i className="fi fi-ts-exclamation-circle"></i>
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="login-success">
                            <i className="fi fi-ts-check-circle"></i>
                            <div style={{ whiteSpace: 'pre-line' }}>{success}</div>
                        </div>
                    )}

                    <div className="form-group">
                        <label>Correo electrónico <span className="required">*</span></label>
                        <input
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder="nombre@correoelectronico.com"
                            disabled={loading}
                        />
                    </div>

                    <div className="form-group">
                        <label>Contraseña</label>
                        <div className="password-input-wrapper">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                placeholder="Ingresa tu contraseña"
                                disabled={loading}
                            />
                            <button
                                type="button"
                                className="btn-toggle-password"
                                onClick={() => setShowPassword(!showPassword)}
                                disabled={loading}
                                title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                            >
                                {showPassword ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                        <line x1="1" y1="1" x2="23" y2="23"></line>
                                    </svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                        <circle cx="12" cy="12" r="3"></circle>
                                    </svg>
                                )}
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="btn-forgot-password"
                        onClick={handleForgotPassword}
                        disabled={loading || resettingPassword}
                    >
                        {resettingPassword ? (
                            <><i className="fi fi-ts-spinner"></i> Procesando...</>
                        ) : (
                            <>¿Olvidé mi contraseña?</>
                        )}
                    </button>

                    <button 
                        type="submit" 
                        className="btn-login"
                        disabled={loading || resettingPassword}
                    >
                        {loading ? (
                            <><i className="fi fi-ts-spinner"></i> Iniciando sesión...</>
                        ) : (
                            <>Log in</>
                        )}
                    </button>

                    <p className="login-no-account">
                        ¿No tienes una cuenta?{' '}
                        <button type="button" className="btn-link-inline" onClick={() => setShowCreateAccount(true)} disabled={loading}>
                            Crear cuenta
                        </button>
                    </p>
                </form>

                <div className="login-footer">
                    <p>¿Necesitas ayuda? <a href="#support">Contacta a Soporte Dinámico</a></p>
                </div>
            </div>

            {/* Modal de Crear Cuenta */}
            {showCreateAccount && (
                <div className="modal-overlay" onClick={() => !creatingAccount && setShowCreateAccount(false)}>
                    <div className="modal-content create-account-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><i className="fi fi-ts-user-plus"></i> Crear Nueva Cuenta</h2>
                            <button
                                className="modal-close"
                                onClick={() => !creatingAccount && setShowCreateAccount(false)}
                                disabled={creatingAccount}
                            >
                                <i className="fi fi-ts-cross"></i>
                            </button>
                        </div>

                        <form onSubmit={handleCreateAccount} className="modal-form">
                            {error && (
                                <div className="login-error">
                                    <i className="fi fi-ts-exclamation-circle"></i>
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="login-success">
                                    <i className="fi fi-ts-check-circle"></i>
                                    <div style={{ whiteSpace: 'pre-line' }}>{success}</div>
                                </div>
                            )}

                            <div className="form-group">
                                <label>Nombre de la Veterinaria <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    type="text"
                                    required
                                    value={newAccountData.name}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, name: e.target.value })}
                                    placeholder="Ej: Clínica Veterinaria San José"
                                    disabled={creatingAccount}
                                />
                            </div>

                            <div className="form-group">
                                <label>Nombre Comercial</label>
                                <input
                                    type="text"
                                    value={newAccountData.business_name}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, business_name: e.target.value })}
                                    placeholder="Opcional: Nombre comercial diferente"
                                    disabled={creatingAccount}
                                />
                            </div>

                            <div className="form-group">
                                <label>Email de Acceso <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    type="email"
                                    required
                                    value={newAccountData.login_email}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, login_email: e.target.value })}
                                    placeholder="usuario@veterinaria.com"
                                    disabled={creatingAccount}
                                />
                                <small className="form-hint-create">Este será tu correo de acceso para entrar a la app. Después podrás configurar el envío de correos en Configuración de correo.</small>
                            </div>

                            <div className="form-group">
                                <label>Contraseña <span style={{ color: '#ef4444' }}>*</span></label>
                                <div className="password-input-wrapper">
                                    <input
                                        type={showCreatePassword ? 'text' : 'password'}
                                        required
                                        value={newAccountData.password}
                                        onChange={(e) => setNewAccountData({ ...newAccountData, password: e.target.value })}
                                        placeholder="Mínimo 8 caracteres"
                                        disabled={creatingAccount}
                                    />
                                    <button
                                        type="button"
                                        className="btn-toggle-password"
                                        onClick={() => setShowCreatePassword(!showCreatePassword)}
                                        disabled={creatingAccount}
                                    >
                                        {showCreatePassword ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                                <line x1="1" y1="1" x2="23" y2="23"></line>
                                            </svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                <circle cx="12" cy="12" r="3"></circle>
                                            </svg>
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Confirmar Contraseña <span style={{ color: '#ef4444' }}>*</span></label>
                                <div className="password-input-wrapper">
                                    <input
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        required
                                        value={newAccountData.confirm_password}
                                        onChange={(e) => setNewAccountData({ ...newAccountData, confirm_password: e.target.value })}
                                        placeholder="Repite la contraseña"
                                        disabled={creatingAccount}
                                    />
                                    <button
                                        type="button"
                                        className="btn-toggle-password"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        disabled={creatingAccount}
                                    >
                                        {showConfirmPassword ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                                <line x1="1" y1="1" x2="23" y2="23"></line>
                                            </svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                <circle cx="12" cy="12" r="3"></circle>
                                            </svg>
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Email de Contacto</label>
                                <input
                                    type="email"
                                    value={newAccountData.email}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, email: e.target.value })}
                                    placeholder="contacto@veterinaria.com (opcional)"
                                    disabled={creatingAccount}
                                />
                            </div>

                            <div className="form-group">
                                <label>Teléfono</label>
                                <input
                                    type="tel"
                                    value={newAccountData.phone}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, phone: e.target.value })}
                                    placeholder="Opcional"
                                    disabled={creatingAccount}
                                />
                            </div>

                            <div className="form-group">
                                <label>Dirección</label>
                                <input
                                    type="text"
                                    value={newAccountData.address}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, address: e.target.value })}
                                    placeholder="Opcional"
                                    disabled={creatingAccount}
                                />
                            </div>

                            <div className="form-group">
                                <label>Provincia <span style={{ color: '#ef4444' }}>*</span></label>
                                <select
                                    required
                                    value={newAccountData.province}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, province: e.target.value })}
                                    disabled={creatingAccount}
                                >
                                    <option value="">Seleccionar...</option>
                                    <option value="1">1. SAN JOSÉ</option>
                                    <option value="2">2. ALAJUELA</option>
                                    <option value="3">3. CARTAGO</option>
                                    <option value="4">4. HEREDIA</option>
                                    <option value="5">5. GUANACASTE</option>
                                    <option value="6">6. PUNTARENAS</option>
                                    <option value="7">7. LIMÓN</option>
                                </select>
                                <small style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                    La provincia define el número de comienzo del expediente médico
                                </small>
                            </div>

                            <div className="form-group">
                                <label>Cédula/RUC</label>
                                <input
                                    type="text"
                                    value={newAccountData.tax_id}
                                    onChange={(e) => setNewAccountData({ ...newAccountData, tax_id: e.target.value })}
                                    placeholder="Opcional"
                                    disabled={creatingAccount}
                                />
                            </div>

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn-cancel"
                                    onClick={() => setShowCreateAccount(false)}
                                    disabled={creatingAccount}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="btn-login"
                                    disabled={creatingAccount}
                                    style={{ 
                                        opacity: creatingAccount ? 0.7 : 1,
                                        cursor: creatingAccount ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    {creatingAccount ? (
                                        <>
                                            <i className="fi fi-ts-spinner" style={{ animation: 'spin 1s linear infinite' }}></i> Creando cuenta...
                                        </>
                                    ) : (
                                        <>
                                            <i className="fi fi-ts-check"></i> Crear Cuenta
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Configuración Manual (Selección Manual) — mismo diseño que en Preferencias */}
            {showManualConfigModal && (
                <div className="modal-overlay" onClick={() => setShowManualConfigModal(false)}>
                    <div className="modal-content modal-smtp-manual" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><i className="fi fi-ts-envelope"></i> Configuración Manual de Correo</h2>
                            <button type="button" className="modal-close" onClick={() => setShowManualConfigModal(false)} aria-label="Cerrar">
                                <i className="fi fi-ts-cross"></i>
                            </button>
                        </div>
                        <div className="modal-body-smtp">
                            <SMTPConfigForm
                                tenantId={null}
                                embedded={true}
                                showTitle={false}
                                onClose={() => setShowManualConfigModal(false)}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Login;
