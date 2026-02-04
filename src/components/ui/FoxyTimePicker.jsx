import React, { useMemo } from 'react';
import FoxySelect from './FoxySelect';

function buildTimes({ start = '07:00', end = '20:00', stepMinutes = 15 }) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const out = [];
  for (let t = startMin; t <= endMin; t += stepMinutes) {
    const hh = String(Math.floor(t / 60)).padStart(2, '0');
    const mm = String(t % 60).padStart(2, '0');
    out.push(`${hh}:${mm}`);
  }
  return out;
}

const FoxyTimePicker = ({
  value,
  onChange,
  start = '07:00',
  end = '20:00',
  stepMinutes = 15,
  disabledTimes = [],
  disabledHint = 'Esta hora no está disponible',
  compact = false
}) => {
  const options = useMemo(() => {
    const times = buildTimes({ start, end, stepMinutes });
    const disabledSet = new Set((disabledTimes || []).map(String));
    return [
      { value: '', label: 'Seleccionar hora...' },
      ...times.map(t => ({ value: t, label: t, disabled: disabledSet.has(String(t)) }))
    ];
  }, [start, end, stepMinutes, disabledTimes]);

  return (
    <FoxySelect
      compact={compact}
      value={value}
      onChange={onChange}
      disabledHint={disabledHint}
      options={options}
      placeholder="Seleccionar hora..."
    />
  );
};

export default FoxyTimePicker;

