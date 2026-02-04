-- =========================================================
-- FOXY VMS - Agregar campos de cédula y provincia a owners
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Agregar campos de cédula y provincia a la tabla owners
ALTER TABLE public.owners
  ADD COLUMN IF NOT EXISTS cedula TEXT,
  ADD COLUMN IF NOT EXISTS province TEXT CHECK (province IN ('1', '2', '3', '4', '5', '6', '7'));

-- Crear índice para búsquedas por cédula
CREATE INDEX IF NOT EXISTS idx_owners_cedula 
  ON public.owners(cedula) 
  WHERE cedula IS NOT NULL;

-- Comentarios en las columnas para documentación
COMMENT ON COLUMN public.owners.cedula IS 'Número de cédula del dueño (datos demográficos)';
COMMENT ON COLUMN public.owners.province IS 'Provincia de residencia: 1=SAN JOSÉ, 2=ALAJUELA, 3=CARTAGO, 4=HEREDIA, 5=GUANACASTE, 6=PUNTARENAS, 7=LIMÓN';
