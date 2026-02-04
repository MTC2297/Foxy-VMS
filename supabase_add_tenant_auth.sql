-- =========================================================
-- AGREGAR CAMPOS DE AUTENTICACIÓN A TENANTS
-- Este script agrega campos de autenticación (email y contraseña)
-- para que cada veterinaria pueda tener acceso SSO
-- =========================================================

-- Agregar campos de autenticación a la tabla tenants
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS login_email TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;

-- Crear índice para búsquedas rápidas por email de login
CREATE INDEX IF NOT EXISTS idx_tenants_login_email ON public.tenants(login_email) WHERE login_email IS NOT NULL;

-- Comentarios
COMMENT ON COLUMN public.tenants.login_email IS 'Email único para autenticación/login de la veterinaria';
COMMENT ON COLUMN public.tenants.password_hash IS 'Hash de la contraseña (usar bcrypt o similar)';
COMMENT ON COLUMN public.tenants.password_changed_at IS 'Fecha del último cambio de contraseña';
COMMENT ON COLUMN public.tenants.last_login_at IS 'Fecha del último inicio de sesión';
