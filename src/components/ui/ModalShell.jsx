import React, { useEffect } from 'react';
import './ModalShell.css';

/**
 * ModalShell — Contrato unificado para modales Foxy VMS.
 * - Backdrop con animación (opacity).
 * - Contenido con animación (opacity + scale).
 * - Botón cerrar "burbuja": círculo, esquina superior derecha por fuera, aria-label="Cerrar", hover naranja.
 * - Sin overflow lateral en móvil.
 */
const ModalShell = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  contentClassName = '',
  overlayClickCloses = true,
  'aria-labelledby': ariaLabelledby,
  'aria-describedby': ariaDescribedby
}) => {
  useEffect(() => {
    if (isOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (e) => {
    if (overlayClickCloses && e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="modal-shell-overlay"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledby}
      aria-describedby={ariaDescribedby}
    >
      <div className={`modal-shell-content foxy-glass ${contentClassName}`.trim()} onClick={(e) => e.stopPropagation()}>
        <div className="modal-shell-header">
          <h2 id="modal-shell-title" className="modal-shell-title">{title}</h2>
          <button
            type="button"
            className="modal-shell-close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            &times;
          </button>
        </div>
        <div className="modal-shell-body">
          {children}
        </div>
        {footer != null && (
          <div className="modal-shell-footer">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default ModalShell;
