-- =========================================================
-- FOXY VMS - Crear MotherVet
-- Este script crea o actualiza el tenant MotherVet
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Crear o actualizar MotherVet
INSERT INTO public.tenants (id, name, business_name, is_active, settings)
VALUES (
  '00000000-0000-0000-0000-000000000001'::uuid,
  'MotherVet',
  'MotherVet - Sistema de Gestión',
  true,
  '{
    "setup_completed": true,
    "is_mother_vet": true,
    "enabled_services": {
      "appointments": true,
      "patients": true,
      "staff": true,
      "inventory": true,
      "services": true,
      "billing": true,
      "reports": true,
      "cash_closing": true
    }
  }'::jsonb
)
ON CONFLICT (id) DO UPDATE
SET 
  name = 'MotherVet',
  business_name = 'MotherVet - Sistema de Gestión',
  settings = '{
    "setup_completed": true,
    "is_mother_vet": true,
    "enabled_services": {
      "appointments": true,
      "patients": true,
      "staff": true,
      "inventory": true,
      "services": true,
      "billing": true,
      "reports": true,
      "cash_closing": true
    }
  }'::jsonb,
  updated_at = NOW();

-- Comentario
COMMENT ON TABLE public.tenants IS 'MotherVet (ID: 00000000-0000-0000-0000-000000000001) es el tenant principal de gestión que controla todas las demás veterinarias.';
