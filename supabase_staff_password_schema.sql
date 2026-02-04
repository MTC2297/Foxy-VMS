-- Script para agregar campos de contraseña a la tabla staff
-- Ejecuta este script en el SQL Editor de Supabase

-- Agregar columna password_hash si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'password_hash'
    ) THEN
        ALTER TABLE staff ADD COLUMN password_hash TEXT;
    END IF;
END $$;

-- Agregar columna password_plain si no existe (para mostrar en preferencias)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'password_plain'
    ) THEN
        ALTER TABLE staff ADD COLUMN password_plain TEXT;
    END IF;
END $$;

-- Agregar columna password_changed_at si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'password_changed_at'
    ) THEN
        ALTER TABLE staff ADD COLUMN password_changed_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Agregar columna password_reset_required si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff' AND column_name = 'password_reset_required'
    ) THEN
        ALTER TABLE staff ADD COLUMN password_reset_required BOOLEAN DEFAULT false;
    END IF;
END $$;

-- Verificar que las columnas se agregaron correctamente
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'staff' 
ORDER BY ordinal_position;
