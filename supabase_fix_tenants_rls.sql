-- =========================================================
-- CORREGIR POLÍTICAS RLS PARA TABLA TENANTS
-- Este script corrige las políticas RLS de la tabla tenants
-- para permitir actualizaciones durante el desarrollo
-- =========================================================

-- Habilitar RLS si no está habilitado
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas existentes que puedan estar causando conflictos
DROP POLICY IF EXISTS "Allow read active tenants" ON public.tenants;
DROP POLICY IF EXISTS "Allow insert tenants" ON public.tenants;
DROP POLICY IF EXISTS "Allow update tenants" ON public.tenants;
DROP POLICY IF EXISTS "Allow delete tenants" ON public.tenants;
DROP POLICY IF EXISTS "Allow all operations on tenants" ON public.tenants;

-- Crear política permisiva para desarrollo (permite todas las operaciones)
-- Esta política permite SELECT, INSERT, UPDATE y DELETE sin restricciones
CREATE POLICY "Allow all operations on tenants" ON public.tenants
  FOR ALL 
  USING (true) 
  WITH CHECK (true);

COMMENT ON POLICY "Allow all operations on tenants" ON public.tenants IS 'Política permisiva para desarrollo. Permite todas las operaciones en la tabla tenants. En producción, debe ser más restrictiva basada en roles de usuario.';
