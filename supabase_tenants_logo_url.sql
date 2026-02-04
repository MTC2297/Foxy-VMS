-- Añade la columna logo_url a la tabla tenants si no existe
-- Ejecuta en Supabase → SQL Editor para que el logo de la veterinaria se guarde en Preferencias

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'logo_url'
    ) THEN
        ALTER TABLE public.tenants ADD COLUMN logo_url TEXT;
        COMMENT ON COLUMN public.tenants.logo_url IS 'Logo de la veterinaria (data URL o URL). Se usa en facturas, prescripciones y PDFs.';
    END IF;
END $$;
