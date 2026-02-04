-- =========================================================
-- Script de diagnóstico para los catálogos
-- Ejecuta este script en Supabase SQL Editor para verificar el estado
-- =========================================================

-- 1. Verificar que las tablas existen
SELECT 
    'vaccines_catalog' as tabla,
    EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'vaccines_catalog'
    ) as existe,
    (SELECT COUNT(*) FROM public.vaccines_catalog) as total_registros,
    (SELECT COUNT(*) FROM public.vaccines_catalog WHERE is_active = true) as activos,
    (SELECT COUNT(*) FROM public.vaccines_catalog WHERE is_active IS NULL) as sin_valor,
    (SELECT COUNT(*) FROM public.vaccines_catalog WHERE is_active = false) as inactivos
UNION ALL
SELECT 
    'medications_catalog' as tabla,
    EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'medications_catalog'
    ) as existe,
    (SELECT COUNT(*) FROM public.medications_catalog) as total_registros,
    (SELECT COUNT(*) FROM public.medications_catalog WHERE is_active = true) as activos,
    (SELECT COUNT(*) FROM public.medications_catalog WHERE is_active IS NULL) as sin_valor,
    (SELECT COUNT(*) FROM public.medications_catalog WHERE is_active = false) as inactivos;

-- 2. Verificar políticas RLS
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename IN ('vaccines_catalog', 'medications_catalog')
ORDER BY tablename, policyname;

-- 3. Verificar si RLS está habilitado
SELECT 
    tablename,
    rowsecurity as rls_habilitado
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('vaccines_catalog', 'medications_catalog');

-- 4. Mostrar algunos registros de ejemplo
SELECT 'Primeras 5 vacunas:' as info;
SELECT id, name, vaccine_type, is_active, created_at 
FROM public.vaccines_catalog 
ORDER BY created_at 
LIMIT 5;

SELECT 'Primeros 5 medicamentos:' as info;
SELECT id, name, active_ingredient, is_active, created_at 
FROM public.medications_catalog 
ORDER BY created_at 
LIMIT 5;

-- 5. Si hay registros con is_active NULL o false, actualizarlos
UPDATE public.vaccines_catalog 
SET is_active = true 
WHERE is_active IS NULL OR is_active = false;

UPDATE public.medications_catalog 
SET is_active = true 
WHERE is_active IS NULL OR is_active = false;

-- 6. Verificar el resultado final
SELECT 
    'vaccines_catalog' as tabla,
    COUNT(*) FILTER (WHERE is_active = true) as activos
FROM public.vaccines_catalog
UNION ALL
SELECT 
    'medications_catalog' as tabla,
    COUNT(*) FILTER (WHERE is_active = true) as activos
FROM public.medications_catalog;
