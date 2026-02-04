-- =========================================================
-- FOXY VMS - Owners schema (Dueños / Clientes)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- 1) Tabla de dueños
CREATE TABLE IF NOT EXISTS public.owners (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Evitar duplicados por nombre (MVP). Más adelante: normalizar por email/teléfono.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'owners_name_unique'
  ) THEN
    ALTER TABLE public.owners
      ADD CONSTRAINT owners_name_unique UNIQUE (name);
  END IF;
END $$;

-- 2) Agregar owner_id a patients (sin romper owner_name existente)
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS owner_id UUID;

-- 3) FK (si no existe)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
      AND tc.table_name = 'patients'
      AND tc.constraint_name = 'patients_owner_id_fkey'
  ) THEN
    ALTER TABLE public.patients
      ADD CONSTRAINT patients_owner_id_fkey
      FOREIGN KEY (owner_id) REFERENCES public.owners(id)
      ON DELETE RESTRICT;
  END IF;
END $$;

-- 4) RLS (modo desarrollo: permitir todo)
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.owners;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.owners
  FOR ALL USING (true) WITH CHECK (true);

-- 5) Migración: crear owners desde patients.owner_name (si no existen)
INSERT INTO public.owners (name)
SELECT DISTINCT TRIM(p.owner_name) AS name
FROM public.patients p
WHERE p.owner_name IS NOT NULL
  AND TRIM(p.owner_name) <> ''
ON CONFLICT (name) DO NOTHING;

-- 6) Migración: asignar patients.owner_id por match de nombre (si owner_id está vacío)
UPDATE public.patients p
SET owner_id = o.id
FROM public.owners o
WHERE p.owner_id IS NULL
  AND p.owner_name IS NOT NULL
  AND TRIM(p.owner_name) <> ''
  AND o.name = TRIM(p.owner_name);

