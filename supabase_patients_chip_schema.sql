-- =========================================================
-- FOXY VMS - Agregar campo chip_number a tabla patients
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Agregar columna chip_number (número de chip rastreador) a la tabla patients
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS chip_number TEXT;

-- Crear índice para búsquedas rápidas por chip
CREATE INDEX IF NOT EXISTS idx_patients_chip_number ON public.patients(chip_number)
  WHERE chip_number IS NOT NULL;

-- Comentario en la columna para documentación
COMMENT ON COLUMN public.patients.chip_number IS 'Número de chip rastreador de la mascota (opcional)';
