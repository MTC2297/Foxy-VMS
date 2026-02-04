// =========================================================
// Servicio de Email - Helper para enviar correos
// =========================================================
// Envía correos únicamente por configuración SMTP. Las llamadas van a /api/send-email;
// en desarrollo Vite (localhost:5173) reenvía /api/* a http://127.0.0.1:3001.

import { formatDateDDMMYYYY } from './dateUtils'
import { logger } from './logger'

const EMAIL_API_URL = (import.meta.env.VITE_EMAIL_API_URL || '').trim().replace(/\/$/, '')

const BACKEND_PORT = 3001

// En desarrollo: usar siempre ruta relativa /api para que el proxy de Vite envíe al backend (evita ERR_CONNECTION_REFUSED a :3001)
const getEmailApiUrl = () => {
  if (import.meta.env.DEV && typeof window !== 'undefined') return '/api/send-email'
  if (EMAIL_API_URL) return `${EMAIL_API_URL}/api/send-email`
  return '/api/send-email'
}

/**
 * Envía un correo electrónico usando la configuración SMTP de la veterinaria
 *
 * @param {Object} options - Opciones del correo
 * @param {string} options.tenant_id - ID de la veterinaria
 * @param {string} options.to_email - Email del destinatario
 * @param {string} options.to_name - Nombre del destinatario (opcional)
 * @param {string} options.subject - Asunto del correo
 * @param {string} options.html - Contenido HTML del correo (opcional)
 * @param {string} options.text - Contenido de texto plano (opcional)
 * @param {string} options.email_type - Tipo de correo: 'appointment_reminder', 'vaccination_reminder', 'custom', etc.
 * @param {string} options.owner_id - ID del dueño/cliente (opcional)
 * @param {string} options.patient_id - ID del paciente (opcional)
 * @param {string} options.appointment_id - ID de la cita (opcional)
 *
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export const sendEmail = async (options) => {
  try {
    const body = {
      tenant_id: options.tenant_id,
      to_email: options.to_email,
      to_name: options.to_name,
      subject: options.subject,
      html: options.html,
      text: options.text,
      email_type: options.email_type || 'custom',
      owner_id: options.owner_id,
      patient_id: options.patient_id,
      appointment_id: options.appointment_id,
    }
    if (options.test_credentials && options.email_type === 'test') {
      body.test_credentials = options.test_credentials
    }
    if (options.attachments && Array.isArray(options.attachments) && options.attachments.length > 0) {
      body.attachments = options.attachments.map((a) => ({
        filename: a.filename || 'attachment.pdf',
        content_base64: a.content_base64,
      }))
    }

    // Siempre intentar backend
      const url = getEmailApiUrl()
      if (import.meta.env.DEV) {
        logger.debug('[Foxy Email] Enviando a:', url)
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        // Mostrar detalles del backend (ej. error SMTP) cuando existan
        const msg = data.details || data.error || res.statusText
        if (import.meta.env.DEV && (data.details || data.error)) {
          logger.warn('[Foxy Email] Backend respondió', res.status, data)
        }
        return { success: false, error: msg }
      }
      if (data.error) {
        return { success: false, error: data.error }
      }
      return { success: true, data }
  } catch (error) {
    logger.error('Error en sendEmail:', error)
    const url = getEmailApiUrl()
    const healthUrl = import.meta.env.DEV
      ? (url.startsWith('http') ? url.replace('/api/send-email', '/health') : `http://localhost:${BACKEND_PORT}/health`)
      : ''
    const hint = import.meta.env.DEV
      ? ` Comprueba que el backend esté en marcha (abre en el navegador: ${healthUrl}).`
      : ''
    return { success: false, error: (error.message || 'Error desconocido') + hint }
  }
}

/**
 * Envía un recordatorio de cita por correo
 * 
 * @param {Object} options
 * @param {string} options.tenant_id - ID de la veterinaria
 * @param {Object} options.appointment - Datos de la cita
 * @param {Object} options.owner - Datos del dueño/cliente
 * @param {Object} options.patient - Datos del paciente (opcional)
 * 
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export const sendAppointmentReminder = async ({ tenant_id, appointment, owner, patient }) => {
  if (!owner?.email) {
    return { success: false, error: 'El cliente no tiene email registrado' }
  }

  const patientName = patient?.name || appointment.pet_name || 'su mascota'
  const appointmentDate = formatDateDDMMYYYY(appointment.date)
  const appointmentTime = appointment.time || ''

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
        .content { background-color: #f9f9f9; padding: 20px; border-radius: 0 0 5px 5px; }
        .info-box { background-color: white; padding: 15px; margin: 15px 0; border-left: 4px solid #4CAF50; }
        .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Recordatorio de Cita Veterinaria</h1>
        </div>
        <div class="content">
          <p>Estimado/a <strong>${owner.name}</strong>,</p>
          
          <p>Le recordamos que tiene una cita programada:</p>
          
          <div class="info-box">
            <p><strong>Paciente:</strong> ${patientName}</p>
            <p><strong>Fecha:</strong> ${appointmentDate}</p>
            ${appointmentTime ? `<p><strong>Hora:</strong> ${appointmentTime}</p>` : ''}
            ${appointment.type ? `<p><strong>Tipo de consulta:</strong> ${appointment.type}</p>` : ''}
          </div>
          
          <p>Por favor, confirme su asistencia o contáctenos si necesita reprogramar.</p>
          
          <p>¡Esperamos verlos pronto!</p>
        </div>
        <div class="footer">
          <p>Este es un correo automático, por favor no responda a este mensaje.</p>
        </div>
      </div>
    </body>
    </html>
  `

  const text = `
Recordatorio de Cita Veterinaria

Estimado/a ${owner.name},

Le recordamos que tiene una cita programada:

Paciente: ${patientName}
Fecha: ${appointmentDate}
${appointmentTime ? `Hora: ${appointmentTime}` : ''}
${appointment.type ? `Tipo de consulta: ${appointment.type}` : ''}

Por favor, confirme su asistencia o contáctenos si necesita reprogramar.

¡Esperamos verlos pronto!
  `.trim()

  return await sendEmail({
    tenant_id,
    to_email: owner.email,
    to_name: owner.name,
    subject: `Recordatorio de Cita - ${patientName}`,
    html,
    text,
    email_type: 'appointment_reminder',
    owner_id: owner.id,
    patient_id: patient?.id,
    appointment_id: appointment.id,
  })
}

/**
 * Envía un recordatorio de vacunación por correo
 * 
 * @param {Object} options
 * @param {string} options.tenant_id - ID de la veterinaria
 * @param {Object} options.owner - Datos del dueño/cliente
 * @param {Object} options.patient - Datos del paciente
 * @param {Object} options.vaccination - Datos de la vacunación
 * 
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export const sendVaccinationReminder = async ({ tenant_id, owner, patient, vaccination }) => {
  if (!owner?.email) {
    return { success: false, error: 'El cliente no tiene email registrado' }
  }

  const nextDueDate = formatDateDDMMYYYY(vaccination.next_due_date)

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #2196F3; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
        .content { background-color: #f9f9f9; padding: 20px; border-radius: 0 0 5px 5px; }
        .info-box { background-color: white; padding: 15px; margin: 15px 0; border-left: 4px solid #2196F3; }
        .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Recordatorio de Vacunación</h1>
        </div>
        <div class="content">
          <p>Estimado/a <strong>${owner.name}</strong>,</p>
          
          <p>Le recordamos que <strong>${patient.name}</strong> tiene una vacunación pendiente:</p>
          
          <div class="info-box">
            <p><strong>Vacuna:</strong> ${vaccination.vaccine_name}</p>
            <p><strong>Próxima fecha:</strong> ${nextDueDate}</p>
            ${vaccination.vaccine_type ? `<p><strong>Tipo:</strong> ${vaccination.vaccine_type}</p>` : ''}
          </div>
          
          <p>Por favor, agende una cita para completar el esquema de vacunación de su mascota.</p>
          
          <p>¡La salud de su mascota es nuestra prioridad!</p>
        </div>
        <div class="footer">
          <p>Este es un correo automático, por favor no responda a este mensaje.</p>
        </div>
      </div>
    </body>
    </html>
  `

  const text = `
Recordatorio de Vacunación

Estimado/a ${owner.name},

Le recordamos que ${patient.name} tiene una vacunación pendiente:

Vacuna: ${vaccination.vaccine_name}
Próxima fecha: ${nextDueDate}
${vaccination.vaccine_type ? `Tipo: ${vaccination.vaccine_type}` : ''}

Por favor, agende una cita para completar el esquema de vacunación de su mascota.

¡La salud de su mascota es nuestra prioridad!
  `.trim()

  return await sendEmail({
    tenant_id,
    to_email: owner.email,
    to_name: owner.name,
    subject: `Recordatorio de Vacunación - ${patient.name}`,
    html,
    text,
    email_type: 'vaccination_reminder',
    owner_id: owner.id,
    patient_id: patient.id,
  })
}

/**
 * Envía un correo personalizado
 * 
 * @param {Object} options
 * @param {string} options.tenant_id - ID de la veterinaria
 * @param {string} options.to_email - Email del destinatario
 * @param {string} options.to_name - Nombre del destinatario
 * @param {string} options.subject - Asunto
 * @param {string} options.message - Mensaje (se convertirá a HTML)
 * @param {Object} options.owner - Datos del dueño/cliente (opcional)
 * 
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
export const sendCustomEmail = async ({ tenant_id, to_email, to_name, subject, message, owner }) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .content { background-color: #f9f9f9; padding: 20px; border-radius: 5px; }
        .message { background-color: white; padding: 15px; margin: 15px 0; white-space: pre-wrap; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="content">
          <p>Estimado/a <strong>${to_name || to_email}</strong>,</p>
          <div class="message">${message.replace(/\n/g, '<br>')}</div>
        </div>
      </div>
    </body>
    </html>
  `

  return await sendEmail({
    tenant_id,
    to_email,
    to_name,
    subject,
    html,
    text: message,
    email_type: 'custom',
    owner_id: owner?.id,
  })
}
