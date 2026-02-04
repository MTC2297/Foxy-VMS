-- =========================================================
-- FOXY VMS - Agregar tenant_id a surgical_procedures
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================
-- Este script agrega la columna tenant_id a la tabla surgical_procedures
-- para soportar multi-tenant

-- Agregar columna tenant_id si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'surgical_procedures' 
        AND column_name = 'tenant_id'
    ) THEN
        ALTER TABLE public.surgical_procedures 
        ADD COLUMN tenant_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid;
        
        -- Crear índice para mejorar el rendimiento de las consultas
        CREATE INDEX IF NOT EXISTS idx_surgical_procedures_tenant_id 
        ON public.surgical_procedures(tenant_id);
        
        -- Agregar foreign key constraint si la tabla tenants existe
        -- (Comentado por si acaso la tabla tenants no existe aún)
        -- ALTER TABLE public.surgical_procedures
        -- ADD CONSTRAINT fk_surgical_procedures_tenant
        -- FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
        
        RAISE NOTICE 'Columna tenant_id agregada exitosamente a surgical_procedures';
    ELSE
        RAISE NOTICE 'La columna tenant_id ya existe en surgical_procedures';
    END IF;
END $$;

-- Actualizar registros existentes con el tenant_id por defecto si es necesario
-- (Solo si hay registros sin tenant_id)
UPDATE public.surgical_procedures 
SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid 
WHERE tenant_id IS NULL;

-- Verificar que la columna se agregó correctamente
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'surgical_procedures' 
AND column_name = 'tenant_id';
