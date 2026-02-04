-- =========================================================
-- FOXY VMS - Prevent double booking (same date + time)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Evita doble reserva: mismo día/hora para citas activas (no Cancelada)
-- Nota: usa índice único parcial para permitir que citas canceladas no bloqueen el slot.
CREATE UNIQUE INDEX IF NOT EXISTS appointments_unique_active_slot
ON public.appointments (date, "time")
WHERE status <> 'Cancelada';

