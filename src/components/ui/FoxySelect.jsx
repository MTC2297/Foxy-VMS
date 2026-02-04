import React, { useEffect, useMemo, useRef, useState } from 'react';
import './FoxySelect.css';

/**
 * FoxySelect (iOS-like custom dropdown)
 * options: [{ value: string, label: string, sublabel?: string, disabled?: boolean }]
 */
const FoxySelect = ({
    value,
    onChange,
    options = [],
    placeholder = 'Seleccionar...',
    disabledHint = 'Esta opción no está disponible',
    disabled = false,
    compact = false,
    fullWidth = true,
    id,
    name
}) => {
    const rootRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [activeIdx, setActiveIdx] = useState(-1);
    const [hint, setHint] = useState('');
    const hintTimer = useRef(null);

    const selected = useMemo(() => options.find(o => String(o.value) === String(value)) || null, [options, value]);

    useEffect(() => {
        const onDocDown = (e) => {
            if (!rootRef.current) return;
            if (!rootRef.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
            if (!open) return;
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((prev) => Math.min(prev + 1, options.length - 1));
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((prev) => Math.max(prev - 1, 0));
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                const opt = options[activeIdx];
                if (opt && !opt.disabled) {
                    onChange?.(opt.value);
                    setOpen(false);
                }
            }
        };
        document.addEventListener('mousedown', onDocDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDocDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open, options, activeIdx, onChange]);

    useEffect(() => {
        return () => {
            if (hintTimer.current) clearTimeout(hintTimer.current);
        };
    }, []);

    const showHint = (text) => {
        setHint(text);
        if (hintTimer.current) clearTimeout(hintTimer.current);
        hintTimer.current = setTimeout(() => setHint(''), 1800);
    };

    useEffect(() => {
        if (open) {
            const idx = options.findIndex(o => String(o.value) === String(value));
            setActiveIdx(idx >= 0 ? idx : 0);
        }
    }, [open, options, value]);

    // Fix z-index stacking context: cuando está abierto dentro de invoice modal,
    // subir el z-index del contenedor padre (items-selector-section) para que supere invoice-bottom-grid
    useEffect(() => {
        if (!open || !rootRef.current) return;
        const isInInvoice = !!rootRef.current.closest?.('.invoice-modal');
        if (!isInInvoice) return;
        
        const itemsSelectorSection = rootRef.current.closest?.('.items-selector-section');
        if (!itemsSelectorSection) return;
        
        const originalZIndex = itemsSelectorSection.style.zIndex || '';
        itemsSelectorSection.style.zIndex = '100'; // Mayor que invoice-bottom-grid (50)
        
        return () => {
            if (itemsSelectorSection) {
                itemsSelectorSection.style.zIndex = originalZIndex;
            }
        };
    }, [open]);

    // Fix para Services: cuando está abierto en filters-bar, elevar el contenedor
    useEffect(() => {
        if (!open || !rootRef.current) return;
        const filtersBar = rootRef.current.closest?.('.filters-bar');
        if (!filtersBar) return;
        
        const originalZIndex = filtersBar.style.zIndex || '';
        filtersBar.style.zIndex = '10000';
        
        return () => {
            if (filtersBar) {
                filtersBar.style.zIndex = originalZIndex;
            }
        };
    }, [open]);

    return (
        <div
            ref={rootRef}
            className={`foxy-select ${compact ? 'compact' : ''} ${fullWidth ? 'full' : ''} ${disabled ? 'disabled' : ''}`}
        >
            {/* Input oculto para que el formulario pueda capturar el valor */}
            {name && (
                <input
                    type="hidden"
                    id={id}
                    name={name}
                    value={value || ''}
                />
            )}
            <button
                type="button"
                id={id ? `${id}-trigger` : undefined}
                className="foxy-select-trigger"
                onClick={() => !disabled && setOpen(v => !v)}
                aria-haspopup="listbox"
                aria-expanded={open}
                disabled={disabled}
            >
                <span className={`foxy-select-value ${selected ? '' : 'placeholder'}`}>
                    {selected ? selected.label : placeholder}
                </span>
                <span className={`foxy-select-chevron ${open ? 'open' : ''}`} aria-hidden="true">▾</span>
            </button>

            {open && (
                <div className="foxy-select-popover" role="listbox">
                    <div className="foxy-select-options">
                        {options.map((opt, idx) => (
                            <button
                                key={`${opt.value}_${idx}`}
                                type="button"
                                className={`foxy-select-option ${String(opt.value) === String(value) ? 'selected' : ''} ${idx === activeIdx ? 'active' : ''} ${opt.disabled ? 'disabled-opt' : ''}`}
                                onMouseEnter={() => setActiveIdx(idx)}
                                onClick={() => {
                                    if (opt.disabled) {
                                        showHint(disabledHint);
                                        return;
                                    }
                                    onChange?.(opt.value);
                                    setOpen(false);
                                }}
                                aria-disabled={!!opt.disabled}
                            >
                                <div className="opt-main">{opt.label}</div>
                                {opt.sublabel ? <div className="opt-sub">{opt.sublabel}</div> : null}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {hint && (
                <div className="foxy-select-hint" role="status" aria-live="polite">
                    {hint}
                </div>
            )}
        </div>
    );
};

export default FoxySelect;

