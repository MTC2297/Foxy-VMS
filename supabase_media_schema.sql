-- =========================================================
-- FOXY VMS - Media/Attachments schema (Adjuntos)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Adjuntos asociados a notas clínicas (SOAP) o pacientes
CREATE TABLE IF NOT EXISTS public.media_attachments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinical_note_id UUID REFERENCES public.clinical_notes(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'image', -- image, video, file
  file_path TEXT NOT NULL,           -- ruta en Storage (bucket/path)
  file_name TEXT,
  mime_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.media_attachments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.media_attachments;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.media_attachments
  FOR ALL USING (true) WITH CHECK (true);

