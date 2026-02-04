import React, { useEffect, useMemo, useRef, useState } from 'react';
import './FoxyDatePicker.css';

function pad2(n) {
    return String(n).padStart(2, '0');
}

function toISODate(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function fromISODate(str) {
    if (!str) return null;
    const [y, m, d] = str.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
}

const FoxyDatePicker = ({
    value,
    onChange,
    minDate,
    maxDate,
    label = 'Seleccionar fecha',
    disabled = false,
    compact = false
}) => {
    const rootRef = useRef(null);
    const [open, setOpen] = useState(false);

    const selectedDate = useMemo(() => fromISODate(value) || new Date(), [value]);
    const [monthCursor, setMonthCursor] = useState(() => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));

    useEffect(() => {
        setMonthCursor(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }, [selectedDate]);

    useEffect(() => {
        const onDocDown = (e) => {
            if (!rootRef.current) return;
            if (!rootRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onDocDown);
        return () => document.removeEventListener('mousedown', onDocDown);
    }, []);

    const monthName = useMemo(() => {
        const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
                           'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        return monthNames[monthCursor.getMonth()];
    }, [monthCursor]);

    const daysGrid = useMemo(() => {
        const firstDay = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1);
        const lastDay = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0);

        // Mon-start index (0..6)
        const jsDay = firstDay.getDay(); // 0 Sun .. 6 Sat
        const offset = (jsDay + 6) % 7; // shift so Mon=0

        const cells = [];
        for (let i = 0; i < offset; i++) cells.push(null);
        for (let d = 1; d <= lastDay.getDate(); d++) {
            cells.push(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), d));
        }
        while (cells.length % 7 !== 0) cells.push(null);
        return cells;
    }, [monthCursor]);

    const isDisabledDate = (d) => {
        if (!d) return true;
        if (minDate) {
            const md = fromISODate(minDate);
            if (md && d < new Date(md.getFullYear(), md.getMonth(), md.getDate())) return true;
        }
        if (maxDate) {
            const xd = fromISODate(maxDate);
            if (xd && d > new Date(xd.getFullYear(), xd.getMonth(), xd.getDate())) return true;
        }
        return false;
    };

    const formattedValue = useMemo(() => {
        if (!value) return '';
        const d = fromISODate(value);
        if (!d) return value;
        return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
    }, [value]);

    return (
        <div ref={rootRef} className={`foxy-date ${compact ? 'compact' : ''} ${disabled ? 'disabled' : ''}`}>
            <button
                type="button"
                className="foxy-date-trigger"
                onClick={() => !disabled && setOpen(v => !v)}
                disabled={disabled}
                aria-haspopup="dialog"
                aria-expanded={open}
            >
                <span className={`foxy-date-value ${value ? '' : 'placeholder'}`}>
                    {value ? formattedValue : label}
                </span>
                <span className={`foxy-date-chevron ${open ? 'open' : ''}`}>▾</span>
            </button>

            {open && (
                <div className="foxy-date-popover" role="dialog" aria-label="Selector de fecha">
                    <div className="foxy-date-head">
                        <button
                            type="button"
                            className="nav-btn nav-btn-prev"
                            onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))}
                            title="Mes anterior"
                        >
                            &lt;
                        </button>
                        <div className="month-title">{monthName}</div>
                        <button
                            type="button"
                            className="nav-btn nav-btn-next"
                            onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))}
                            title="Mes siguiente"
                        >
                            &gt;
                        </button>
                    </div>

                    <div className="dow-row">
                        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
                            <div key={d} className="dow">{d}</div>
                        ))}
                    </div>

                    <div className="grid">
                        {daysGrid.map((d, idx) => {
                            if (!d) return <div key={idx} className="cell empty" />;
                            const iso = toISODate(d);
                            const selected = iso === value;
                            const disabledCell = isDisabledDate(d);
                            return (
                                <button
                                    key={iso}
                                    type="button"
                                    className={`cell day ${selected ? 'selected' : ''}`}
                                    disabled={disabledCell}
                                    onClick={() => {
                                        onChange?.(iso);
                                        setOpen(false);
                                    }}
                                >
                                    {d.getDate()}
                                </button>
                            );
                        })}
                    </div>

                    <div className="quick-row">
                        <button
                            type="button"
                            className="quick-btn quick-btn-clear"
                            onClick={() => {
                                onChange?.('');
                                setOpen(false);
                            }}
                        >
                            Borrar
                        </button>
                        <button
                            type="button"
                            className="quick-btn quick-btn-today"
                            onClick={() => {
                                const today = new Date();
                                const iso = toISODate(today);
                                if (!isDisabledDate(today)) {
                                    onChange?.(iso);
                                    setOpen(false);
                                }
                            }}
                        >
                            Hoy
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FoxyDatePicker;

