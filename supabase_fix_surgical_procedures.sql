-- =========================================================
-- FOXY VMS - Corregir tabla surgical_procedures
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================
-- Este script agrega las columnas faltantes (tenant_id y price) a surgical_procedures

-- 1. Agregar columna tenant_id si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'surgical_procedures' 
        AND column_name = 'tenant_id'
    ) THEN
        -- Primero agregar la columna sin NOT NULL constraint
        ALTER TABLE public.surgical_procedures 
        ADD COLUMN tenant_id UUID;
        
        -- Actualizar registros existentes con un tenant_id por defecto
        UPDATE public.surgical_procedures 
        SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid 
        WHERE tenant_id IS NULL;
        
        -- Ahora hacer la columna NOT NULL
        ALTER TABLE public.surgical_procedures 
        ALTER COLUMN tenant_id SET NOT NULL;
        
        -- Agregar foreign key constraint si la tabla tenants existe
        -- (Comentado por si acaso la tabla tenants no existe aún)
        -- ALTER TABLE public.surgical_procedures
        -- ADD CONSTRAINT fk_surgical_procedures_tenant
        -- FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
        
        -- Crear índice para mejorar el rendimiento
        CREATE INDEX IF NOT EXISTS idx_surgical_procedures_tenant_id 
        ON public.surgical_procedures(tenant_id);
        
        RAISE NOTICE 'Columna tenant_id agregada exitosamente a surgical_procedures';
    ELSE
        RAISE NOTICE 'La columna tenant_id ya existe en surgical_procedures';
    END IF;
END $$;

-- 2. Agregar columna price si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'surgical_procedures' 
        AND column_name = 'price'
    ) THEN
        ALTER TABLE public.surgical_procedures 
        ADD COLUMN price DECIMAL(10,2) DEFAULT 0.00;
        
        RAISE NOTICE 'Columna price agregada exitosamente a surgical_procedures';
    ELSE
        RAISE NOTICE 'La columna price ya existe en surgical_procedures';
    END IF;
END $$;

-- Verificar las columnas agregadas
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'surgical_procedures' 
AND column_name IN ('tenant_id', 'price')
ORDER BY column_name;
