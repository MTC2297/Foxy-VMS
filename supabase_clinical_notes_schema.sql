-- =========================================================
-- FOXY VMS - Clinical notes schema (SOAP)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

CREATE TABLE IF NOT EXISTS public.clinical_notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  subjective TEXT,
  objective TEXT,
  analysis TEXT,
  plan TEXT,
  vitals JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.clinical_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.clinical_notes;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.clinical_notes
  FOR ALL USING (true) WITH CHECK (true);

