/**
 * Foxy VMS - Backend mínimo para envío de correos vía SMTP (Nodemailer)
 * Endpoint: POST /api/send-email
 * Credenciales SMTP se leen de Supabase; la contraseña se almacena cifrada y solo se descifra aquí.
 */

import 'dotenv/config'
import express from 'express'
import nodemailer from 'nodemailer'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

const app = express()
const PORT = process.env.PORT || 3001

// Supabase client (service role para leer smtp_configs y escribir email_logs)
const supabaseUrl = process.env.SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const encryptionKey = process.env.ENCRYPTION_KEY // clave para descifrar contraseñas SMTP

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
})

// Límite alto para permitir PDFs con logo embebido (facturas/recetas por correo). Si usas nginx, añade: client_max_body_size 50m;
app.use(express.json({ limit: '50mb' }))

// CORS: permitir origen del frontend (ajusta en producción)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

function getEncryptionKey () {
  if (!encryptionKey) return null
  const keyBuffer = Buffer.from(encryptionKey, 'utf8')
  if (keyBuffer.length < 32) {
    return crypto.scryptSync(encryptionKey, 'foxy-smtp-salt', 32)
  }
  return keyBuffer.length > 32 ? keyBuffer.subarray(0, 32) : keyBuffer
}

function decrypt (encrypted, key) {
  try {
    const raw = Buffer.from(encrypted, 'base64')
    if (raw.length < 12 + 16 + 1) return encrypted // demasiado corto para nuestro formato
    const iv = raw.subarray(0, 12)
    const authTag = raw.subarray(12, 28)
    const ciphertext = raw.subarray(28)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(authTag)
    return decipher.update(ciphertext) + decipher.final('utf8')
  } catch {
    return encrypted
  }
}

/**
 * Descifra la contraseña SMTP almacenada en Supabase.
 * Formato esperado: base64(iv + authTag + ciphertext) con AES-256-GCM (iv 12 bytes, tag 16 bytes).
 * Si no hay ENCRYPTION_KEY o el valor no parece cifrado, se devuelve tal cual (compatibilidad con contraseñas en claro).
 */
function decryptPassword (encrypted) {
  if (!encrypted || typeof encrypted !== 'string') return ''
  const key = getEncryptionKey()
  if (!key) return encrypted
  return decrypt(encrypted, key)
}

/**
 * Cifra la contraseña SMTP para almacenar en Supabase.
 * Formato: base64(iv + authTag + ciphertext) con AES-256-GCM.
 */
function encryptPassword (plain) {
  if (!plain || typeof plain !== 'string') return ''
  const key = getEncryptionKey()
  if (!key) return plain
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return Buffer.concat([iv, authTag, enc]).toString('base64')
}

/**
 * POST /api/smtp-config
 * Guarda la configuración SMTP del tenant. La contraseña se cifra en el backend antes de guardar.
 * Body: { tenant_id, user, password, from_name?, from_email?, host, port, secure }
 */
app.post('/api/smtp-config', async (req, res) => {
  try {
    const { tenant_id, user, password, from_name, from_email, host, port, secure } = req.body || {}
    if (!tenant_id || !user || !password) {
      return res.status(400).json({ error: 'Faltan datos requeridos: tenant_id, user, password' })
    }
    const encryptedPassword = encryptPassword(password)
    const fromEmail = (from_email || user).trim()
    const payload = {
      tenant_id,
      host: (host || '').trim() || `smtp.${user.split('@')[1]}`,
      port: Number(port) || 587,
      secure: Boolean(secure),
      user: user.trim(),
      password: encryptedPassword,
      from_name: (from_name || '').trim() || null,
      from_email: fromEmail,
      is_active: true,
      is_verified: false
    }
    const { data: existing } = await supabase
      .from('smtp_configs')
      .select('id')
      .eq('tenant_id', tenant_id)
      .maybeSingle()
    if (existing) {
      const { error } = await supabase
        .from('smtp_configs')
        .update(payload)
        .eq('id', existing.id)
        .select()
        .single()
      if (error) {
        console.error('Error actualizando smtp_configs:', error)
        return res.status(500).json({ error: error.message })
      }
    } else {
      const { error } = await supabase
        .from('smtp_configs')
        .insert([payload])
        .select()
        .single()
      if (error) {
        console.error('Error insertando smtp_configs:', error)
        return res.status(500).json({ error: error.message })
      }
    }
    return res.status(200).json({ success: true, message: 'Configuración guardada' })
  } catch (err) {
    console.error('Error guardando smtp-config:', err)
    return res.status(500).json({ error: err.message || 'Error interno' })
  }
})

/**
 * POST /api/send-email
 * Body: { tenant_id, to_email, subject, to_name?, html?, text?, email_type?, owner_id?, patient_id?, appointment_id? }
 * Para prueba desde el formulario (email_type === 'test'): opcional test_credentials { user, password, host?, port?, secure?, from_email?, from_name? }
 *   Solo se usan si to_email coincide con el usuario (envío a uno mismo).
 */
app.post('/api/send-email', async (req, res) => {
  const send500 = (details) => {
    if (!res.headersSent) res.status(500).json({ error: 'Error al enviar el correo', details: details || 'Error interno' })
  }
  try {
    const body = req.body || {}
    const { tenant_id, to_email, subject, to_name, html, text, email_type, owner_id, patient_id, appointment_id, test_credentials } = body

    if (!tenant_id || !to_email || !subject) {
      return res.status(400).json({
        error: 'Faltan datos requeridos: tenant_id, to_email, subject'
      })
    }

    const logPayload = () => ({
      tenant_id,
      to_email,
      to_name: to_name || null,
      subject,
      email_type: email_type || 'custom',
      owner_id: owner_id || null,
      patient_id: patient_id || null,
      appointment_id: appointment_id || null
    })

    let transporter
    let fromEmail
    let fromName

    const isTestWithFormCredentials = email_type === 'test' &&
      test_credentials &&
      typeof test_credentials === 'object' &&
      test_credentials.user &&
      test_credentials.password &&
      (to_email === test_credentials.user || to_email === (test_credentials.from_email || test_credentials.user))

    if (isTestWithFormCredentials) {
      const userStr = String(test_credentials.user || '').trim()
      fromEmail = (test_credentials.from_email || userStr || '').trim() || userStr
      fromName = (test_credentials.from_name || '').trim() || fromEmail
      const host = (test_credentials.host || '').trim() || (userStr.includes('@') ? `smtp.${userStr.split('@')[1]}` : 'smtp.gmail.com')
      transporter = nodemailer.createTransport({
        host,
        port: Number(test_credentials.port) || 587,
        secure: Boolean(test_credentials.secure),
        auth: {
          user: userStr,
          pass: test_credentials.password || ''
        }
      })
    } else {
      const { data: smtpRow, error: configError } = await supabase
        .from('smtp_configs')
        .select('*')
        .eq('tenant_id', tenant_id)
        .eq('is_active', true)
        .maybeSingle()

      if (configError) {
        console.error('Error leyendo smtp_configs:', configError)
        return res.status(500).json({ error: 'Error al obtener configuración SMTP' })
      }

      if (!smtpRow) {
        return res.status(404).json({
          error: 'No hay correo configurado. Ve a Configuración de correo y configura usuario, contraseña y servidor SMTP de tu proveedor.'
        })
      }

      const passwordPlain = decryptPassword(smtpRow.password)
      fromName = smtpRow.from_name || smtpRow.from_email || smtpRow.user || 'noreply'
      fromEmail = smtpRow.from_email || smtpRow.user
      if (!fromEmail) {
        return res.status(400).json({ error: 'Configuración SMTP incompleta: falta from_email o user' })
      }

      transporter = nodemailer.createTransport({
        host: smtpRow.host,
        port: Number(smtpRow.port) || 587,
        secure: Boolean(smtpRow.secure),
        auth: {
          user: smtpRow.user,
          pass: passwordPlain
        }
      })
    }

    const attachments = []
    for (const a of body.attachments || []) {
      try {
        if (!a || typeof a.filename !== 'string' || !a.content_base64) continue
        let raw = String(a.content_base64).replace(/\s/g, '')
        if (raw.startsWith('data:')) {
          const comma = raw.indexOf(',')
          if (comma !== -1) raw = raw.slice(comma + 1)
        }
        if (!raw.length) continue
        const buf = Buffer.from(raw, 'base64')
        if (buf.length === 0) continue
        attachments.push({
          filename: a.filename,
          content: buf,
          contentType: (a.filename || '').toLowerCase().endsWith('.pdf') ? 'application/pdf' : undefined
        })
      } catch (attErr) {
        console.error('Error decodificando adjunto:', attErr)
        // Continuar sin ese adjunto en lugar de fallar todo el envío
      }
    }

    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: to_email,
      subject,
      text: text || (html ? html.replace(/<[^>]+>/g, '') : ''),
      html: html || undefined,
      ...(attachments.length > 0 && { attachments })
    }

    await transporter.sendMail(mailOptions)

    const { error: logError } = await supabase.from('email_logs').insert({
      ...logPayload(),
      status: 'sent',
      sent_at: new Date().toISOString()
    })
    if (logError) console.error('Error escribiendo email_logs:', logError)

    return res.status(200).json({ success: true, message: 'Correo enviado correctamente' })
  } catch (err) {
    console.error('Error enviando correo:', err)

    try {
      const tenant_id = req.body?.tenant_id
      const to_email = req.body?.to_email
      const to_name = req.body?.to_name
      const subject = req.body?.subject
      const email_type = req.body?.email_type || 'custom'
      const owner_id = req.body?.owner_id
      const patient_id = req.body?.patient_id
      const appointment_id = req.body?.appointment_id
      const errorMessage = err.message || String(err)
      const is535 = /535|Authentication unsuccessful|user credentials were incorrect/i.test(errorMessage)

      if (tenant_id && to_email && subject) {
        await supabase.from('email_logs').insert({
          tenant_id,
          to_email,
          to_name: to_name || null,
          subject,
          email_type,
          status: 'failed',
          error_message: errorMessage,
          owner_id: owner_id || null,
          patient_id: patient_id || null,
          appointment_id: appointment_id || null
        }).then(({ error }) => { if (error) console.error('Error escribiendo email_logs (failed):', error) })
      }

      let details = errorMessage
      if (is535) {
        details += ' Sugerencia: con Microsoft 365/Outlook usa una contraseña de aplicación (no la contraseña normal) si tienes 2FA, y habilita Autenticación SMTP en el centro de administración para ese buzón.'
      }

      return res.status(500).json({
        error: 'Error al enviar el correo',
        details
      })
    } catch (innerErr) {
      console.error('Error en catch de send-email:', innerErr)
      if (!res.headersSent) {
        return res.status(500).json({
          error: 'Error al enviar el correo',
          details: err.message || String(err)
        })
      }
    }
  }
})

app.get('/', (req, res) => {
  res.json({ service: 'foxy-email-backend', ok: true, message: 'Backend de correo activo. Endpoint: POST /api/send-email. Estado: GET /health' })
})

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'foxy-email-backend' })
})

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'foxy-email-backend', via: 'api' })
})

// Manejador global: cualquier error no capturado devuelve JSON (evita "Internal Server Error" en HTML)
app.use((err, req, res, next) => {
  console.error('Error no capturado:', err)
  if (!res.headersSent) {
    const status = err.status || err.statusCode || 500
    const details = err.message || String(err)
    const is413 = status === 413 || /entity too large|payload too large/i.test(details)
    res.status(status).json({
      error: is413 ? 'El PDF o adjunto es demasiado grande. Reduzca el tamaño del logo en Preferencias.' : 'Error interno del servidor',
      details
    })
  }
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Foxy Email Backend escuchando en http://localhost:${PORT}`)
  console.log(`También en http://127.0.0.1:${PORT}`)
  console.log('Endpoint: POST /api/send-email')
})
