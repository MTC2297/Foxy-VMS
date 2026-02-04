-- =========================================================
-- HABILITAR CREDENCIALES DE ACCESO PARA MOTHERVET
-- Este script configura el email y contraseña para acceder a MotherVet
-- =========================================================

-- Email: mtubito@soportedinamico.com
-- Contraseña: Buz7z3bjkN

-- Habilitar extensión pgcrypto si no está habilitada
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Calcular el hash SHA-256 de la contraseña
-- El hash SHA-256 de "Buz7z3bjkN" es: eeb1342d84e889259d96a374b0dba3baca9c130f332bfa5a048228259b1a18a3
-- Calculado con: crypto.createHash('sha256').update('Buz7z3bjkN').digest('hex')

-- Actualizar MotherVet con credenciales
-- Opción 1: Usar el hash pre-calculado (más confiable)
UPDATE public.tenants
SET 
    login_email = 'mtubito@soportedinamico.com',
    password_hash = 'eeb1342d84e889259d96a374b0dba3baca9c130f332bfa5a048228259b1a18a3',
    password_changed_at = NOW()
WHERE id = '00000000-0000-0000-0000-000000000001'
   OR name = 'MotherVet'
   OR name = 'Veterinaria Principal';

-- Opción 2: Si prefieres calcular el hash en PostgreSQL (descomenta la siguiente línea y comenta la anterior)
-- password_hash = encode(digest('Buz7z3bjkN', 'sha256'), 'hex'),

-- Verificar que se actualizó correctamente
SELECT 
    id,
    name,
    login_email,
    CASE 
        WHEN password_hash IS NOT NULL THEN 'Sí' 
        ELSE 'No' 
    END as tiene_contraseña,
    password_changed_at
FROM public.tenants
WHERE id = '00000000-0000-0000-0000-000000000001'
   OR name = 'MotherVet'
   OR name = 'Veterinaria Principal';
