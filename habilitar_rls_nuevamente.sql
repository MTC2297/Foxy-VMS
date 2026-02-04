-- =========================================================
-- Script para volver a habilitar RLS después del diagnóstico
-- Ejecuta este script después de diagnosticar el problema
-- =========================================================

-- Volver a habilitar RLS
ALTER TABLE public.vaccines_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medications_catalog ENABLE ROW LEVEL SECURITY;

-- Eliminar todas las políticas existentes
DROP POLICY IF EXISTS "Allow public read access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow public write access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow public update access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.vaccines_catalog;

DROP POLICY IF EXISTS "Allow public read access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow public write access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow public update access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.medications_catalog;

-- Crear políticas nuevas con acceso público completo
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

-- Verificar que RLS está habilitado y las políticas están activas
SELECT 
    tablename,
    rowsecurity as rls_habilitado
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('vaccines_catalog', 'medications_catalog');

SELECT 
    schemaname,
    tablename,
    policyname,
    cmd
FROM pg_policies 
WHERE tablename IN ('vaccines_catalog', 'medications_catalog')
ORDER BY tablename, policyname;
