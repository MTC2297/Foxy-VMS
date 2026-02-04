import React, { useEffect, useMemo, useRef, useState } from 'react';
import './FoxyCombobox.css';

/**
 * FoxyCombobox (searchable iOS-like dropdown)
 * options: [{ value: string, label: string, sublabel?: string, disabled?: boolean, meta?: any }]
 */
const FoxyCombobox = ({
    value,
    onChange,
    options = [],
    placeholder = 'Buscar...',
    disabled = false,
    compact = false,
    fullWidth = true,
    allowCustom = true
}) => {
    const rootRef = useRef(null);
    const inputRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [dirty, setDirty] = useState(false);
    const [activeIdx, setActiveIdx] = useState(0);

    const selected = useMemo(() => options.find(o => String(o.value) === String(value)) || null, [options, value]);

    useEffect(() => {
        // keep query in sync with selected value when closed
        if (!open) {
            setQuery(selected?.label || value || '');
            setDirty(false);
        }
    }, [value, open, selected]);

    const filtered = useMemo(() => {
        // Si está cerrado, no mostrar nada
        if (!open) return [];
        
        // Si está abierto pero no hay query (o query está vacío), mostrar todas las opciones
        const q = (query || '').trim().toLowerCase();
        if (!q) {
            return options;
        }
        
        // Si hay query, filtrar las opciones
        const filteredOptions = options.filter(o => {
            const hay = `${o.label || ''} ${o.sublabel || ''}`.toLowerCase();
            return hay.includes(q);
        });
        return filteredOptions;
    }, [options, query, open]);

    useEffect(() => {
        if (open) setDirty(false);
    }, [open]);

    useEffect(() => {
        const onDocDown = (e) => {
            if (!rootRef.current) return;
            // No cerrar si el clic es en el botón toggle (dejamos que el toggle maneje su propio estado)
            if (rootRef.current.querySelector('.foxy-combobox-toggle')?.contains(e.target)) {
                return;
            }
            // Cerrar solo si el clic está fuera del componente
            if (!rootRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocDown);
        return () => document.removeEventListener('mousedown', onDocDown);
    }, []);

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

    const commitValue = (val) => {
        onChange?.(val);
        setOpen(false);
        inputRef.current?.blur?.();
    };

    return (
        <div ref={rootRef} className={`foxy-combobox ${compact ? 'compact' : ''} ${fullWidth ? 'full' : ''} ${disabled ? 'disabled' : ''}`}>
            <div className="foxy-combobox-trigger">
                <input
                    ref={inputRef}
                    className="foxy-combobox-input"
                    value={open ? query : (selected?.label || value || '')}
                    placeholder={placeholder}
                    disabled={disabled}
                    onFocus={() => {
                        if (!disabled) {
                            setOpen(true);
                            setQuery('');
                            setDirty(false);
                        }
                    }}
                    onChange={(e) => {
                        const v = e.target.value;
                        setQuery(v);
                        setDirty(true);
                        if (allowCustom) onChange?.(v);
                        if (!open) setOpen(true);
                        setActiveIdx(0);
                    }}
                    onKeyDown={(e) => {
                        if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) setOpen(true);
                        if (!open) return;
                        if (e.key === 'Escape') setOpen(false);
                        if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setActiveIdx((prev) => Math.min(prev + 1, filtered.length - 1));
                        }
                        if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setActiveIdx((prev) => Math.max(prev - 1, 0));
                        }
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            const opt = filtered[activeIdx];
                            if (opt && !opt.disabled) commitValue(opt.value);
                        }
                    }}
                />
                <button
                    type="button"
                    className="foxy-combobox-toggle"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (disabled) return;
                        setOpen(v => !v);
                        if (!open) {
                            setTimeout(() => inputRef.current?.focus?.(), 0);
                        } else {
                            inputRef.current?.blur?.();
                        }
                    }}
                    aria-label={open ? "Cerrar opciones" : "Abrir opciones"}
                >
                    <span className={`chev ${open ? 'open' : ''}`}>▾</span>
                </button>
            </div>

            {open && (
                <div className="foxy-combobox-popover" role="listbox">
                    <div className="foxy-combobox-options">
                        {filtered.length === 0 ? (
                            <div className="foxy-combobox-empty">Sin resultados</div>
                        ) : (
                            filtered.map((opt, idx) => (
                                <button
                                    key={`${opt.value}_${idx}`}
                                    type="button"
                                    className={`foxy-combobox-option ${String(opt.value) === String(value) ? 'selected' : ''} ${idx === activeIdx ? 'active' : ''} ${opt.disabled ? 'disabled-opt' : ''}`}
                                    onMouseEnter={() => setActiveIdx(idx)}
                                    onClick={() => {
                                        if (opt.disabled) return;
                                        commitValue(opt.value);
                                    }}
                                    aria-disabled={!!opt.disabled}
                                >
                                    <div className="opt-main">{opt.label}</div>
                                    {opt.sublabel ? <div className="opt-sub">{opt.sublabel}</div> : null}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default FoxyCombobox;

