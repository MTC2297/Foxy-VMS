/**
 * Wrapper que muestra el formulario de configuración SMTP con tenantId del contexto.
 * El módulo ya no está en el sidebar: se usa SMTPConfigForm en Login (Selección Manual) y en Preferencias (Configuración avanzada de correo).
 */
import React from 'react'
import { useTenant } from '../contexts/TenantContext'
import SMTPConfigForm from './SMTPConfigForm'

const SMTPConfig = () => {
  const { tenantId } = useTenant()
  return <SMTPConfigForm tenantId={tenantId} embedded={false} showTitle={true} />
}

export default SMTPConfig
