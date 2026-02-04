/**
 * Logger centralizado Foxy VMS.
 * Solo emite en desarrollo (import.meta.env.DEV).
 * En producción no se escribe en consola.
 */
const isDev = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV;

export const logger = {
    debug(...args) {
        if (isDev && typeof console !== 'undefined' && console.debug) {
            console.debug(...args);
        }
    },
    info(...args) {
        if (isDev && typeof console !== 'undefined' && console.info) {
            console.info(...args);
        }
    },
    warn(...args) {
        if (isDev && typeof console !== 'undefined' && console.warn) {
            console.warn(...args);
        }
    },
    error(...args) {
        if (isDev && typeof console !== 'undefined' && console.error) {
            console.error(...args);
        }
    },
};
