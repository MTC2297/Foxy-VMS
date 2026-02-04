-- =========================================================
-- AGREGAR CAMPO PARA MARCAR CONTRASEÑAS TEMPORALES
-- Este script agrega un campo para indicar que la contraseña
-- es temporal y debe ser cambiada
-- =========================================================

-- Agregar campo para indicar que la contraseña requiere cambio
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS password_reset_required BOOLEAN DEFAULT false;

-- Comentario
COMMENT ON COLUMN public.tenants.password_reset_required IS 'Indica si la contraseña es temporal y debe ser cambiada en el próximo login';
