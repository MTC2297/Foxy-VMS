-- =========================================================
-- FOXY VMS - Migración: Establecer password_plain para tenants existentes
-- Ejecuta este script en Supabase SQL Editor DESPUÉS de ejecutar supabase_password_plain_schema.sql
-- =========================================================

-- Este script establece un valor temporal en password_plain para tenants existentes
-- que no tienen password_plain pero tienen password_hash
-- NOTA: Como las contraseñas están hasheadas, no podemos recuperar el texto plano original
-- Los usuarios deberán establecer su contraseña manualmente desde el modal de credenciales

-- Verificar qué tenants no tienen password_plain
SELECT 
    id, 
    name, 
    login_email, 
    CASE 
        WHEN password_plain IS NULL OR password_plain = '' THEN 'Sin contraseña en texto plano'
        ELSE 'Tiene contraseña'
    END as estado_password
FROM public.tenants
ORDER BY name;

-- Si necesitas establecer un valor por defecto temporal (por ejemplo, para testing):
-- UPDATE public.tenants
-- SET password_plain = 'Temporal123'
-- WHERE (password_plain IS NULL OR password_plain = '')
--   AND password_hash IS NOT NULL;

-- IMPORTANTE: Los tenants existentes necesitarán establecer su contraseña manualmente
-- desde el modal de credenciales, ya que no podemos recuperar el texto plano desde el hash.
