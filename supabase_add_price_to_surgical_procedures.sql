-- =========================================================
-- FOXY VMS - Agregar columna price a surgical_procedures
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================
-- Este script agrega la columna price a la tabla surgical_procedures
-- para permitir facturación de procedimientos quirúrgicos

-- Agregar columna price si no existe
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

-- Verificar que la columna se agregó correctamente
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'surgical_procedures' 
AND column_name = 'price';
