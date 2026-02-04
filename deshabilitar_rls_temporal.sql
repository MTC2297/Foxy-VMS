-- =========================================================
-- Script TEMPORAL para deshabilitar RLS y diagnosticar
-- ⚠️ SOLO PARA DESARROLLO - NO USAR EN PRODUCCIÓN
-- =========================================================

-- Deshabilitar RLS temporalmente en los catálogos
ALTER TABLE public.vaccines_catalog DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.medications_catalog DISABLE ROW LEVEL SECURITY;

-- Verificar que RLS está deshabilitado
SELECT 
    tablename,
    rowsecurity as rls_habilitado
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('vaccines_catalog', 'medications_catalog');

-- Probar consultas directas
SELECT COUNT(*) as total_vacunas FROM public.vaccines_catalog;
SELECT COUNT(*) as total_medicamentos FROM public.medications_catalog;

-- Mostrar algunos registros
SELECT id, name, vaccine_type, is_active FROM public.vaccines_catalog LIMIT 5;
SELECT id, name, active_ingredient, is_active FROM public.medications_catalog LIMIT 5;
