import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useTenant } from '../contexts/TenantContext'
import { sendCustomEmail } from '../lib/emailService'
import { logger } from '../lib/logger'
import './SendEmailModal.css'

const SendEmailModal = ({ isOpen, onClose, ownerId, patientId, appointmentId }) => {
  const { tenantId } = useTenant()
  const [loading, setLoading] = useState(false)
  const [owners, setOwners] = useState([])
  const [selectedOwner, setSelectedOwner] = useState(null)
  const [emailData, setEmailData] = useState({
    to_email: '',
    to_name: '',
    subject: '',
    message: '',
  })
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (isOpen && tenantId) {
      loadOwners()
      if (ownerId) {
        loadOwnerData(ownerId)
      }
    }
  }, [isOpen, tenantId, ownerId])

  const loadOwners = async () => {
    try {
      const { data, error } = await supabase
        .from('owners')
        .select('id, name, email')
        .order('name')

      if (error) throw error
      setOwners(data || [])
    } catch (error) {
      logger.error('Error cargando dueños:', error)
    }
  }

  const loadOwnerData = async (id) => {
    try {
      const { data, error } = await supabase
        .from('owners')
        .select('id, name, email')
        .eq('id', id)
        .single()

      if (error) throw error
      if (data) {
        setSelectedOwner(data)
        setEmailData(prev => ({
          ...prev,
          to_email: data.email || '',
          to_name: data.name || '',
        }))
      }
    } catch (error) {
      logger.error('Error cargando dueño:', error)
    }
  }

  const handleOwnerChange = (e) => {
    const ownerId = e.target.value
    const owner = owners.find(o => o.id === ownerId)
    if (owner) {
      setSelectedOwner(owner)
      setEmailData(prev => ({
        ...prev,
        to_email: owner.email || '',
        to_name: owner.name || '',
      }))
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setEmailData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setResult(null)

    try {
      if (!emailData.to_email || !emailData.subject || !emailData.message) {
        setResult({
          type: 'error',
          message: 'Por favor complete todos los campos requeridos'
        })
        setLoading(false)
        return
      }

      const response = await sendCustomEmail({
        tenant_id: tenantId,
        to_email: emailData.to_email,
        to_name: emailData.to_name,
        subject: emailData.subject,
        message: emailData.message,
        owner: selectedOwner,
      })

      if (response.success) {
        setResult({
          type: 'success',
          message: 'Correo enviado exitosamente'
        })
        // Limpiar formulario después de 2 segundos
        setTimeout(() => {
          setEmailData({
            to_email: '',
            to_name: '',
            subject: '',
            message: '',
          })
          setSelectedOwner(null)
          onClose()
        }, 2000)
      } else {
        setResult({
          type: 'error',
          message: response.error || 'Error enviando correo'
        })
      }
    } catch (error) {
      logger.error('Error enviando correo:', error)
      setResult({
        type: 'error',
        message: error.message || 'Error desconocido'
      })
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="send-email-modal-overlay" onClick={onClose}>
      <div className="send-email-modal" onClick={(e) => e.stopPropagation()}>
        <div className="send-email-modal-header">
          <h2>Enviar Correo</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="send-email-form">
          {!ownerId && (
            <div className="form-group">
              <label htmlFor="owner_select">
                Cliente <span className="required">*</span>
              </label>
              <select
                id="owner_select"
                value={selectedOwner?.id || ''}
                onChange={handleOwnerChange}
                required
              >
                <option value="">Seleccionar cliente...</option>
                {owners.map(owner => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name} {owner.email ? `(${owner.email})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="to_email">
              Email Destinatario <span className="required">*</span>
            </label>
            <input
              type="email"
              id="to_email"
              name="to_email"
              value={emailData.to_email}
              onChange={handleChange}
              required
              disabled={!!ownerId}
            />
          </div>

          <div className="form-group">
            <label htmlFor="to_name">
              Nombre Destinatario
            </label>
            <input
              type="text"
              id="to_name"
              name="to_name"
              value={emailData.to_name}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="subject">
              Asunto <span className="required">*</span>
            </label>
            <input
              type="text"
              id="subject"
              name="subject"
              value={emailData.subject}
              onChange={handleChange}
              placeholder="Ej: Recordatorio de cita"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="message">
              Mensaje <span className="required">*</span>
            </label>
            <textarea
              id="message"
              name="message"
              value={emailData.message}
              onChange={handleChange}
              rows="8"
              placeholder="Escribe tu mensaje aquí..."
              required
            />
          </div>

          {result && (
            <div className={`result-message result-${result.type}`}>
              {result.type === 'success' && '✓ '}
              {result.type === 'error' && '✗ '}
              {result.message}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              onClick={onClose}
              className="btn-cancel"
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-send"
              disabled={loading}
            >
              {loading ? 'Enviando...' : 'Enviar Correo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default SendEmailModal
