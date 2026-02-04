-- =========================================================
-- FOXY VMS - Prescriptions schema (Recetas / Cuidados)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  owner_name TEXT,
  type TEXT NOT NULL CHECK (type IN ('recipe', 'care')),
  medications JSONB,         -- para 'recipe'
  care_instructions TEXT,    -- para 'care'
  notes TEXT,
  signature_data TEXT,       -- dataURL (PNG) de la firma
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.prescriptions;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.prescriptions
  FOR ALL USING (true) WITH CHECK (true);

