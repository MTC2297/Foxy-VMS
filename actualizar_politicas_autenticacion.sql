-- =========================================================
-- Script para actualizar políticas RLS cuando implementes autenticación
-- =========================================================
-- Ejecuta este script cuando tu aplicación tenga autenticación de usuarios

-- Eliminar políticas públicas temporales
DROP POLICY IF EXISTS "Allow public read access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow public read access" ON public.medications_catalog;

-- Crear políticas para usuarios autenticados
CREATE POLICY "Allow all operations for authenticated users" ON public.vaccines_catalog
    FOR ALL
    USING (auth.role() = 'authenticated');

CREATE POLICY "Allow all operations for authenticated users" ON public.medications_catalog
    FOR ALL
    USING (auth.role() = 'authenticated');

-- Nota: Si necesitas políticas más específicas (solo lectura para algunos usuarios, etc.),
-- puedes crear políticas adicionales según tus necesidades.
