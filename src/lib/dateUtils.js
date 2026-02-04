/**
 * Utilidades de formato de fecha para la app.
 * Formato de visualización: DD/MM/YYYY (día/mes/año).
 */

/**
 * Parsea una cadena YYYY-MM-DD o ISO como fecha local (evita desfase por UTC).
 * @param {string} dateStr - "YYYY-MM-DD" o ISO
 * @returns {{ y: number, m: number, d: number } | null}
 */
function parseDateLocal(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null
  const part = dateStr.split('T')[0].trim()
  if (part.length < 10) return null
  const y = parseInt(part.slice(0, 4), 10)
  const m = parseInt(part.slice(5, 7), 10)
  const d = parseInt(part.slice(8, 10), 10)
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null
  return { y, m, d }
}

/**
 * Formatea una fecha para mostrar como DD/MM/YYYY.
 * Acepta: string "YYYY-MM-DD", string ISO, o objeto Date.
 * @param {string | Date} value
 * @returns {string} "DD/MM/YYYY" o '' si no válido
 */
export function formatDateDDMMYYYY(value) {
  if (value == null) return ''
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ''
    const d = String(value.getDate()).padStart(2, '0')
    const m = String(value.getMonth() + 1).padStart(2, '0')
    const y = value.getFullYear()
    return `${d}/${m}/${y}`
  }
  const parsed = parseDateLocal(String(value))
  if (!parsed) return ''
  const d = String(parsed.d).padStart(2, '0')
  const m = String(parsed.m).padStart(2, '0')
  return `${d}/${m}/${parsed.y}`
}

/**
 * Fecha y hora: DD/MM/YYYY HH:mm (para ISO o Date).
 * @param {string | Date} value
 * @returns {string}
 */
export function formatDateTimeDDMMYYYY(value) {
  if (value == null) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const y = date.getFullYear()
  const h = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${d}/${m}/${y} ${h}:${min}`
}

/**
 * Formato largo en español (ej: "lunes, 15 de enero de 2025").
 * @param {string | Date} value
 * @returns {string}
 */
export function formatDateLong(value) {
  if (value == null) return ''
  let date
  if (value instanceof Date) {
    date = Number.isNaN(value.getTime()) ? null : value
  } else {
    const p = parseDateLocal(String(value))
    date = p ? new Date(p.y, p.m - 1, p.d) : null
  }
  if (!date) return ''
  return date.toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}
