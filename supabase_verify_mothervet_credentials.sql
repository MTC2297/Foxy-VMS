-- =========================================================
-- VERIFICAR Y CORREGIR CREDENCIALES DE MOTHERVET
-- Este script verifica y corrige las credenciales de acceso
-- =========================================================

-- Habilitar extensión pgcrypto si no está habilitada
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Verificar el estado actual
SELECT 
    id,
    name,
    login_email,
    CASE 
        WHEN password_hash IS NOT NULL THEN 'Sí' 
        ELSE 'No' 
    END as tiene_contraseña,
    password_hash,
    is_active,
    password_reset_required
FROM public.tenants
WHERE id = '00000000-0000-0000-0000-000000000001'
   OR name = 'MotherVet'
   OR name = 'Veterinaria Principal'
   OR login_email = 'mtubito@soportedinamico.com';

-- Actualizar con las credenciales correctas
-- Hash SHA-256 de "Buz7z3bjkN" = eeb1342d84e889259d96a374b0dba3baca9c130f332bfa5a048228259b1a18a3
UPDATE public.tenants
SET 
    login_email = 'mtubito@soportedinamico.com',
    password_hash = 'eeb1342d84e889259d96a374b0dba3baca9c130f332bfa5a048228259b1a18a3',
    password_changed_at = NOW(),
    password_reset_required = false,
    is_active = true
WHERE id = '00000000-0000-0000-0000-000000000001'
   OR name = 'MotherVet'
   OR name = 'Veterinaria Principal';

-- Si no existe el tenant de MotherVet, crearlo
INSERT INTO public.tenants (
    id,
    name,
    business_name,
    login_email,
    password_hash,
    password_changed_at,
    password_reset_required,
    is_active,
    settings
)   
SELECT 
    '00000000-0000-0000-0000-000000000001'::uuid,
    'MotherVet',
    'MotherVet',
    'mtubito@soportedinamico.com',
    'eeb1342d84e889259d96a374b0dba3baca9c130f332bfa5a048228259b1a18a3',
    NOW(),
    false,
    true,
    '{"enabled_services": {"appointments": true, "patients": true, "staff": true, "inventory": true, "services": true, "billing": true, "reports": true, "cash_closing": true}}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM public.tenants 
    WHERE id = '00000000-0000-0000-0000-000000000001'
       OR name = 'MotherVet'
);

-- Verificar el resultado final
SELECT 
    id,
    name,
    login_email,
    CASE 
        WHEN password_hash = 'eeb1342d84e889259d96a374b0dba3baca9c130f332bfa5a048228259b1a18a3' THEN '✅ Correcto'
        WHEN password_hash IS NOT NULL THEN '⚠️ Diferente'
        ELSE '❌ Sin contraseña'
    END as estado_contraseña,
    is_active,
    password_reset_required
FROM public.tenants
WHERE id = '00000000-0000-0000-0000-000000000001'
   OR name = 'MotherVet'
   OR login_email = 'mtubito@soportedinamico.com';
