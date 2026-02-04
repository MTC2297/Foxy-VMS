/**
 * Detección automática de proveedor SMTP según el dominio del email.
 * Para dominios conocidos (Gmail, Outlook, Yahoo, etc.) devuelve host, port y secure.
 * Para dominios propios devuelve valores por defecto (smtp.<dominio>) y marca isCustomDomain.
 */

const KNOWN_PROVIDERS = [
  {
    domains: ['gmail.com', 'googlemail.com'],
    host: 'smtp.gmail.com',
    port: 587,
    secure: false
  },
  {
    domains: ['outlook.com', 'hotmail.com', 'hotmail.es', 'live.com', 'live.es', 'msn.com', 'outlook.es'],
    host: 'smtp-mail.outlook.com',
    port: 587,
    secure: false
  },
  {
    domains: ['yahoo.com', 'yahoo.es', 'yahoo.com.mx'],
    host: 'smtp.mail.yahoo.com',
    port: 587,
    secure: false
  },
  {
    domains: ['office365.com', 'outlook.office365.com'],
    host: 'smtp.office365.com',
    port: 587,
    secure: false
  }
]

// Dominios propios que usan Microsoft 365/Outlook (correo corporativo con servidor Outlook)
const CUSTOM_DOMAINS_USING_OFFICE365 = [
  'soportedinamico.com'
]

/**
 * Obtiene el dominio de un email (parte después de @), en minúsculas.
 * @param {string} email
 * @returns {string|null}
 */
function getDomainFromEmail (email) {
  if (!email || typeof email !== 'string') return null
  const trimmed = email.trim()
  const at = trimmed.indexOf('@')
  if (at === -1) return null
  return trimmed.slice(at + 1).toLowerCase()
}

/**
 * Devuelve la configuración SMTP para un email.
 * - Si el dominio es conocido (Gmail, Outlook, Yahoo, Office365), devuelve { host, port, secure, isCustomDomain: false }.
 * - Si es dominio propio, devuelve { host: 'smtp.<dominio>', port: 587, secure: false, isCustomDomain: true }.
 * @param {string} email - Email del remitente (ej: usuario@gmail.com)
 * @returns {{ host: string, port: number, secure: boolean, isCustomDomain: boolean }|null}
 */
export function getSmtpConfigForEmail (email) {
  const domain = getDomainFromEmail(email)
  if (!domain) return null

  for (const provider of KNOWN_PROVIDERS) {
    if (provider.domains.includes(domain)) {
      return {
        host: provider.host,
        port: provider.port,
        secure: provider.secure,
        isCustomDomain: false
      }
    }
  }

  // Dominio propio que usa Microsoft 365 (ej. correo @soportedinamico.com con Outlook)
  if (CUSTOM_DOMAINS_USING_OFFICE365.includes(domain)) {
    return {
      host: 'smtp.office365.com',
      port: 587,
      secure: false,
      isCustomDomain: false
    }
  }

  // Dominio propio: valor por defecto smtp.<dominio>
  return {
    host: `smtp.${domain}`,
    port: 587,
    secure: false,
    isCustomDomain: true
  }
}

/**
 * Indica si el email pertenece a un dominio propio (no Gmail, Outlook, Yahoo, Office365).
 * @param {string} email
 * @returns {boolean}
 */
export function isCustomDomain (email) {
  const config = getSmtpConfigForEmail(email)
  return config ? config.isCustomDomain : false
}
