import React, { createContext, useContext, useState, useCallback } from 'react';
import './Toast.css';

const ToastContext = createContext(null);

export const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
};

const TOAST_DURATION_MS = 4500;

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback((message, type = 'success') => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        setToasts((prev) => [...prev, { id, message, type }]);
        setTimeout(() => removeToast(id), TOAST_DURATION_MS);
    }, [removeToast]);

    const showSuccess = useCallback((message) => showToast(message, 'success'), [showToast]);
    const showError = useCallback((message) => showToast(message, 'error'), [showToast]);

    const value = { showToast, showSuccess, showError };

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div className="foxy-toast-container" role="region" aria-label="Notificaciones">
                {toasts.map((t) => (
                    <div
                        key={t.id}
                        className={`foxy-toast foxy-toast--${t.type}`}
                        role="alert"
                    >
                        <span className="foxy-toast-icon">
                            {t.type === 'success' ? (
                                <i className="fi fi-ts-check" aria-hidden />
                            ) : (
                                <i className="fi fi-ts-exclamation" aria-hidden />
                            )}
                        </span>
                        <span className="foxy-toast-message">{t.message}</span>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};
