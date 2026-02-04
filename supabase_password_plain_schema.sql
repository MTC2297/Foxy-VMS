-- =========================================================
-- FOXY VMS - Agregar campo password_plain para almacenar contraseñas en texto plano
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Agregar columna password_plain a la tabla tenants
ALTER TABLE public.tenants
ADD COLUMN IF NOT EXISTS password_plain TEXT;

-- Comentario para documentar el propósito del campo
COMMENT ON COLUMN public.tenants.password_plain IS 'Contraseña en texto plano para que los usuarios puedan ver y gestionar sus contraseñas. Solo visible para administradores de MotherVet.';

-- Verificar que la columna se creó correctamente
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'tenants' 
  AND column_name = 'password_plain';
