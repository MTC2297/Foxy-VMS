-- =========================================================
-- Script para verificar y corregir políticas RLS
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- 1. Verificar políticas actuales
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

-- 2. Verificar si RLS está habilitado
SELECT 
    tablename,
    rowsecurity as rls_habilitado
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('vaccines_catalog', 'medications_catalog');

-- 3. Eliminar todas las políticas existentes (para empezar limpio)
DROP POLICY IF EXISTS "Allow public read access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow public write access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow public read access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow public write access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.medications_catalog;

-- 4. Crear políticas nuevas con acceso público completo
-- Para vaccines_catalog
CREATE POLICY "Allow public read access" ON public.vaccines_catalog
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public write access" ON public.vaccines_catalog
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access" ON public.vaccines_catalog
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Para medications_catalog
CREATE POLICY "Allow public read access" ON public.medications_catalog
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public write access" ON public.medications_catalog
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access" ON public.medications_catalog
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- 5. Verificar que las políticas se crearon correctamente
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

-- 6. Probar una consulta directa para verificar acceso
SELECT COUNT(*) as total_vacunas FROM public.vaccines_catalog WHERE is_active = true;
SELECT COUNT(*) as total_medicamentos FROM public.medications_catalog WHERE is_active = true;
