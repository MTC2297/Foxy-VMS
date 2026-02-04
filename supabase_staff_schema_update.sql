-- Script para actualizar la tabla staff con columnas faltantes
-- Ejecuta este script en el SQL Editor de Supabase

-- Agregar columna photo_url si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'photo_url'
    ) THEN
        ALTER TABLE staff ADD COLUMN photo_url TEXT;
    END IF;
END $$;

-- Agregar columna permissions si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'permissions'
    ) THEN
        ALTER TABLE staff ADD COLUMN permissions JSONB DEFAULT '{
            "agenda": true,
            "facturacion": false,
            "pacientes_dueños": true,
            "staff_clinico": false,
            "inventario": false,
            "servicios": false,
            "finanzas": false,
            "cierre_caja": false
        }'::jsonb;
    END IF;
END $$;

-- Verificar que las columnas se agregaron correctamente
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'staff' 
ORDER BY ordinal_position;
