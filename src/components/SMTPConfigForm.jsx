/**
 * Formulario reutilizable de Configuración de correo (SMTP).
 * Se usa en: Login (Selección Manual), Preferencias (Configuración avanzada de correo).
 * Props: tenantId (opcional; si es null, al guardar se guarda en sessionStorage para aplicar tras login),
 *        embedded (boolean, estilos para modal), onClose (opcional), onSaved (opcional), showTitle (boolean).
 */
import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getSmtpConfigForEmail } from '../lib/smtpProviderDetection'
import { sendEmail } from '../lib/emailService'
import { logger } from '../lib/logger'
import './SMTPConfig.css'

const EMAIL_API_URL = (import.meta.env.VITE_EMAIL_API_URL || '').trim().replace(/\/$/, '')
// En desarrollo: usar siempre ruta relativa /api para que el proxy de Vite envíe al backend (evita ERR_CONNECTION_REFUSED a :3001)
const getApiBaseUrl = () => {
  if (import.meta.env.DEV && typeof window !== 'undefined') return ''
  return EMAIL_API_URL || ''
}

const PENDING_SMTP_KEY = 'pending_smtp_config'

export function getPendingSmtpConfig() {
  try {
    const raw = sessionStorage.getItem(PENDING_SMTP_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function clearPendingSmtpConfig() {
  sessionStorage.removeItem(PENDING_SMTP_KEY)
}

/** Aplica la configuración SMTP guardada en sessionStorage (tras login) al tenant actual. */
export async function applyPendingSmtpConfig(tenantId) {
  const pending = getPendingSmtpConfig()
  if (!pending || !tenantId) return false
  const base = getApiBaseUrl()
  const url = base ? `${base}/api/smtp-config` : '/api/smtp-config'
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...pending, tenant_id: tenantId }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok) {
      clearPendingSmtpConfig()
      return true
    }
    return false
  } catch {
    return false
  }
}

export default function SMTPConfigForm({ tenantId = null, embedded = false, onClose, onSaved, showTitle = true }) {
  const [loading, setLoading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [config, setConfig] = useState({
    host: '',
    port: 587,
    secure: false,
    user: '',
    password: '',
    from_name: '',
    from_email: '',
  })
  const [isCustomDomain, setIsCustomDomain] = useState(false)

  useEffect(() => {
    if (tenantId) loadConfig()
    else {
      const pending = getPendingSmtpConfig()
      if (pending) {
        setConfig({
          host: pending.host || '',
          port: pending.port ?? 587,
          secure: Boolean(pending.secure),
          user: pending.user || '',
          password: pending.password || '',
          from_name: pending.from_name || '',
          from_email: pending.from_email || pending.user || '',
        })
      }
    }
  }, [tenantId])

  const loadConfig = async () => {
    if (!tenantId) return
    try {
      const { data, error } = await supabase
        .from('smtp_configs')
        .select('tenant_id, host, port, secure, user, from_email, from_name, is_verified, last_test_at')
        .eq('tenant_id', tenantId)
        .maybeSingle()

      if (error && error.code !== 'PGRST116') {
        logger.error('Error cargando configuración SMTP:', error)
        return
      }

      if (data) {
        const smtp = getSmtpConfigForEmail(data.user || data.from_email)
        setConfig({
          host: data.host || (smtp?.host ?? ''),
          port: data.port ?? smtp?.port ?? 587,
          secure: data.secure ?? smtp?.secure ?? false,
          user: data.user || '',
          password: '',
          from_name: data.from_name || '',
          from_email: data.from_email || data.user || '',
        })
        setIsCustomDomain(smtp?.isCustomDomain ?? false)
        setTestResult({
          type: data.is_verified ? 'success' : 'warning',
          message: data.is_verified ? 'Configuración verificada' : 'Configuración no verificada',
          lastTest: data.last_test_at,
        })
      }
    } catch (error) {
      logger.error('Error:', error)
    }
  }

  const handleEmailChange = (e) => {
    const email = e.target.value.trim()
    const smtp = getSmtpConfigForEmail(email)
    setConfig((prev) => ({
      ...prev,
      user: email,
      from_email: email,
      ...(smtp && {
        host: prev.host && showAdvanced ? prev.host : smtp.host,
        port: prev.port && showAdvanced ? prev.port : smtp.port,
        secure: prev.secure && showAdvanced ? prev.secure : smtp.secure,
      }),
    }))
    setIsCustomDomain(smtp?.isCustomDomain ?? false)
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setConfig((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handlePortChange = (e) => {
    const port = parseInt(e.target.value) || 587
    setConfig((prev) => ({
      ...prev,
      port,
      secure: port === 465,
    }))
  }

  const saveViaBackend = async (payload) => {
    const base = getApiBaseUrl()
    const url = base ? `${base}/api/smtp-config` : '/api/smtp-config'
    if (!base && !import.meta.env.DEV) throw new Error('Backend de correo no configurado (VITE_EMAIL_API_URL).')
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || data.details || 'Error guardando configuración')
    return data
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setTestResult(null)

    try {
      if (!config.user || !config.password) {
        setTestResult({ type: 'error', message: 'Por favor ingresa tu correo y contraseña o App Password' })
        setLoading(false)
        return
      }

      const fromEmail = (config.from_email || config.user).trim()
      const detectedHost = getSmtpConfigForEmail(config.user)?.host
      const host = (showAdvanced ? (config.host || detectedHost) : detectedHost) || `smtp.${(config.user || '').split('@')[1] || 'localhost'}`
      const configData = {
        host: host.trim(),
        port: parseInt(config.port) || 587,
        secure: Boolean(config.secure),
        user: config.user.trim(),
        password: config.password,
        from_name: (config.from_name || '').trim() || null,
        from_email: fromEmail,
        is_active: true,
        is_verified: false,
      }

      if (tenantId) {
        const payload = { ...configData, tenant_id: tenantId }
        if (EMAIL_API_URL) {
          await saveViaBackend(payload)
        } else {
          const { data: existing } = await supabase
            .from('smtp_configs')
            .select('id')
            .eq('tenant_id', tenantId)
            .maybeSingle()

          if (existing) {
            const { error } = await supabase
              .from('smtp_configs')
              .update(payload)
              .eq('id', existing.id)
              .select()
              .single()
            if (error) throw error
          } else {
            const { error } = await supabase
              .from('smtp_configs')
              .insert([payload])
              .select()
              .single()
            if (error) throw error
          }
        }
        await loadConfig()
        setTestResult({ type: 'success', message: 'Configuración guardada. Puedes probar el envío de correo.' })
        onSaved?.()
      } else {
        sessionStorage.setItem(PENDING_SMTP_KEY, JSON.stringify(configData))
        setTestResult({ type: 'success', message: 'Configuración guardada. Inicia sesión para aplicarla.' })
        onSaved?.()
      }
    } catch (error) {
      logger.error('Error guardando configuración SMTP:', error)
      setTestResult({ type: 'error', message: error.message || 'Error guardando la configuración' })
    } finally {
      setLoading(false)
    }
  }

  const handleTest = async () => {
    if (!tenantId) {
      setTestResult({ type: 'error', message: 'Inicia sesión para probar el envío.' })
      return
    }
    setTesting(true)
    setTestResult(null)

    try {
      if (!config.user || !config.password) {
        setTestResult({ type: 'error', message: 'Por favor completa correo y contraseña y guarda primero' })
        setTesting(false)
        return
      }

      const result = await sendEmail({
        tenant_id: tenantId,
        to_email: config.from_email || config.user,
        to_name: config.from_name || 'Prueba',
        subject: 'Prueba de Configuración SMTP - Foxy VMS',
        html: `<h2>¡Configuración SMTP correcta!</h2><p>Si recibes este correo, tu configuración está funcionando.</p><p>Fecha: ${new Date().toLocaleString('es-ES')}</p>`,
        text: '¡Configuración SMTP correcta! Si recibes este correo, tu configuración está funcionando.',
        email_type: 'test',
        test_credentials: {
          user: config.user,
          password: config.password,
          host: config.host,
          port: config.port,
          secure: config.secure,
          from_email: config.from_email || config.user,
          from_name: config.from_name,
        },
      })

      if (result.success) {
        await supabase
          .from('smtp_configs')
          .update({ is_verified: true, last_test_at: new Date().toISOString(), last_test_result: 'success', last_test_error: null })
          .eq('tenant_id', tenantId)
        setTestResult({
          type: 'success',
          message: 'Correo de prueba enviado. Revisa tu bandeja (y spam). Si cambiaste la contraseña, pulsa Guardar para que también funcione al facturar y en otros envíos.',
        })
        await loadConfig()
      } else {
        const extra = isCustomDomain ? ' Tu dominio puede requerir configuración manual en Configuración avanzada.' : ''
        setTestResult({ type: 'error', message: (result.error || 'Error enviando correo de prueba') + extra })
      }
    } catch (error) {
      setTestResult({ type: 'error', message: error.message || 'Error enviando correo de prueba' })
    } finally {
      setTesting(false)
    }
  }

  const wrapperClass = embedded ? 'smtp-config-container smtp-config-embedded' : 'smtp-config-container'

  return (
    <div className={wrapperClass}>
      {showTitle && (
        <div className="smtp-config-header">
          <h2>Configuración de correo</h2>
          <p className="smtp-config-subtitle">
            Configura el servidor SMTP de tu proveedor (Gmail, Outlook, Yahoo, etc.) para enviar recordatorios y facturas por correo.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="smtp-config-form">
        <div className="smtp-config-section">
          <h3>Datos de acceso</h3>

          <div className="form-group">
            <label htmlFor="smtp-user">Correo electrónico <span className="required">*</span></label>
            <input
              type="email"
              id="smtp-user"
              name="user"
              value={config.user}
              onChange={handleEmailChange}
              placeholder="tu-email@gmail.com"
              required
            />
            <small className="form-hint">
              Gmail, Outlook, Yahoo y Microsoft 365 se configuran solos. Para correo corporativo (@tudominio.com) usa Configuración avanzada si falla.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="smtp-password">Contraseña o App Password <span className="required">*</span></label>
            <input
              type="password"
              id="smtp-password"
              name="password"
              value={config.password}
              onChange={handleChange}
              placeholder="Tu contraseña o App Password"
              required
            />
            <small className="form-hint">
              Gmail: usa una &quot;App Password&quot;.
              <a href="https://support.google.com/accounts/answer/185833" target="_blank" rel="noopener noreferrer"> Ver cómo</a>.
              Outlook/Microsoft 365: si tienes verificación en dos pasos, crea una &quot;Contraseña de aplicación&quot; en
              <a href="https://account.microsoft.com/security" target="_blank" rel="noopener noreferrer"> account.microsoft.com → Seguridad</a>.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="smtp-from_name">Nombre del remitente (Nombre veterinaria)</label>
            <input
              type="text"
              id="smtp-from_name"
              name="from_name"
              value={config.from_name}
              onChange={handleChange}
              placeholder="Clínica Veterinaria XYZ"
            />
            <small className="form-hint">Nombre que verán los clientes en el correo.</small>
          </div>
        </div>

        <div className="smtp-config-advanced-toggle">
          <button type="button" className="btn-link" onClick={() => setShowAdvanced((v) => !v)}>
            {showAdvanced ? 'Ocultar' : 'Mostrar'} configuración avanzada — Servidor SMTP / Puerto
          </button>
        </div>

        {(showAdvanced || isCustomDomain) && (
          <div className="smtp-config-section smtp-config-advanced">
            <h3>Configuración avanzada (solo si tu correo es corporativo)</h3>
            <p className="form-hint">Proveedores habituales se configuran automáticamente. Solo necesitas esto si tu correo es @tudominio.com y el envío falla.</p>

            <div className="form-group">
              <label htmlFor="smtp-host">Servidor SMTP</label>
              <input
                type="text"
                id="smtp-host"
                name="host"
                value={config.host}
                onChange={handleChange}
                placeholder="smtp.tudominio.com"
              />
            </div>

            <div className="form-group">
              <label htmlFor="smtp-port">Puerto</label>
              <select id="smtp-port" name="port" value={config.port} onChange={handlePortChange}>
                <option value="587">587 (TLS)</option>
                <option value="465">465 (SSL)</option>
                <option value="25">25</option>
              </select>
            </div>

            <div className="form-group checkbox-group">
              <label>
                <input type="checkbox" name="secure" checked={config.secure} onChange={handleChange} />
                Usar SSL (puerto 465)
              </label>
            </div>
          </div>
        )}

        {testResult && (
          <div className={`test-result test-result-${testResult.type}`}>
            <strong>
              {testResult.type === 'success' && '✓ '}
              {testResult.type === 'error' && '✗ '}
              {testResult.type === 'warning' && '⚠ '}
            </strong>
            {testResult.message}
            {testResult.lastTest && (
              <small className="test-timestamp">Última prueba: {new Date(testResult.lastTest).toLocaleString('es-ES')}</small>
            )}
          </div>
        )}

        <div className="smtp-config-actions">
          {tenantId && (
            <button type="button" onClick={handleTest} disabled={loading || testing || !config.user} className="btn-test">
              {testing ? 'Probando...' : 'Probar configuración'}
            </button>
          )}
          <button type="submit" disabled={loading || testing} className="btn-save">
            {loading ? 'Guardando...' : 'Guardar'}
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="btn-cancel">
              Cerrar
            </button>
          )}
        </div>
      </form>

      <div className="smtp-config-help">
        <h4>Proveedores configurados automáticamente</h4>
        <div className="help-providers">
          <div className="help-provider">
            <strong>Gmail / Google</strong>
            <ul><li>smtp.gmail.com:587</li><li>Usa App Password</li></ul>
          </div>
          <div className="help-provider">
            <strong>Outlook / Hotmail</strong>
            <ul><li>smtp-mail.outlook.com:587</li></ul>
          </div>
          <div className="help-provider">
            <strong>Yahoo</strong>
            <ul><li>smtp.mail.yahoo.com:587</li><li>App Password recomendada</li></ul>
          </div>
          <div className="help-provider">
            <strong>Microsoft 365 / Outlook (dominio propio, ej. @soportedinamico)</strong>
            <ul>
              <li>smtp.office365.com — Puerto 587 — Seguro: desactivado (usa STARTTLS)</li>
              <li>Usuario: tu correo completo (ej. usuario@soportedinamico.com)</li>
              <li>Si tienes 2FA: usa una <strong>contraseña de aplicación</strong> (no la contraseña normal). Crear en: cuenta Microsoft → Seguridad → Contraseñas de aplicación.</li>
              <li>Si falla 535: en el centro de administración de Microsoft 365, habilita <strong>Autenticación SMTP</strong> para el buzón (Usuarios → usuario → Correo → Autenticación SMTP).</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
