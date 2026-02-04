/**
 * Manejo centralizado de errores para Foxy VMS.
 * Clasificación de errores de Supabase/PostgREST para decidir fallbacks (tabla/columna no existe, RLS).
 */

/**
 * Indica si el error corresponde a "tabla o relación no encontrada".
 * Incluye: Could not find the table, relation, does not exist, schema cache, PGRST116, 42P01.
 * @param {Error|{ message?: string, code?: string }} error
 * @returns {boolean}
 */
export function isTableOrRelationNotFound(error) {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    const code = error.code || '';
    return (
        msg.includes('could not find the table') ||
        msg.includes('relation') && msg.includes('does not exist') ||
        msg.includes('does not exist') ||
        msg.includes('schema cache') ||
        code === 'PGRST116' ||
        code === '42P01'
    );
}

/**
 * Indica si el error corresponde a "columna no encontrada" (42703 o mensaje con "column").
 * @param {Error|{ message?: string, code?: string }} error
 * @returns {boolean}
 */
export function isColumnNotFound(error) {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    const code = error.code || '';
    return code === '42703' || (msg.includes('column') && msg.includes('does not exist'));
}

/**
 * Indica si el error es de permisos o RLS.
 * @param {Error|{ message?: string, code?: string }} error
 * @returns {boolean}
 */
export function isRlsOrPermissionError(error) {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    const code = error.code || '';
    return (
        msg.includes('permission denied') ||
        msg.includes('new row violates row-level security') ||
        msg.includes('row-level security') ||
        code === 'PGRST301'
    );
}

/**
 * Combina tabla/relación no encontrada, columna no encontrada y RLS/permisos.
 * Útil para decidir "retornar datos vacíos sin alertar" en lugar de error crítico.
 * @param {Error|{ message?: string, code?: string }} error
 * @returns {boolean}
 */
export function isMissingTableOrColumnOrRls(error) {
    return isTableOrRelationNotFound(error) || isColumnNotFound(error) || isRlsOrPermissionError(error);
}

/**
 * Devuelve el código de error si existe.
 * @param {Error|{ code?: string }} error
 * @returns {string|undefined}
 */
export function getErrorCode(error) {
    return error?.code;
}
