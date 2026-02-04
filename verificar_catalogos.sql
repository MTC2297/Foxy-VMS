-- Script para verificar que las tablas de catálogos existen y tienen datos

-- Verificar tabla de vacunas
SELECT 
    'vaccines_catalog' as tabla,
    COUNT(*) as total_registros,
    COUNT(*) FILTER (WHERE is_active = true) as activos
FROM public.vaccines_catalog;

-- Verificar tabla de medicamentos
SELECT 
    'medications_catalog' as tabla,
    COUNT(*) as total_registros,
    COUNT(*) FILTER (WHERE is_active = true) as activos
FROM public.medications_catalog;

-- Verificar políticas RLS
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies 
WHERE tablename IN ('vaccines_catalog', 'medications_catalog');

-- Verificar que las tablas existen
SELECT 
    table_name,
    table_schema
FROM information_schema.tables 
WHERE table_schema = 'public' 
    AND table_name IN ('vaccines_catalog', 'medications_catalog');
