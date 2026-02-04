-- =========================================================
-- FOXY VMS - Agregar aspectos legales a notas clínicas
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Agregar campos legales a clinical_notes
ALTER TABLE public.clinical_notes
  ADD COLUMN IF NOT EXISTS veterinarian_id UUID REFERENCES public.staff(id),
  ADD COLUMN IF NOT EXISTS veterinarian_license TEXT,
  ADD COLUMN IF NOT EXISTS consultation_reason TEXT,
  ADD COLUMN IF NOT EXISTS digital_signature TEXT; -- DataURL de firma digital

-- Crear índice para búsquedas por veterinario
CREATE INDEX IF NOT EXISTS idx_clinical_notes_veterinarian 
  ON public.clinical_notes(veterinarian_id)
  WHERE veterinarian_id IS NOT NULL;

-- Comentarios en las columnas para documentación
COMMENT ON COLUMN public.clinical_notes.veterinarian_id IS 'ID del veterinario responsable que creó la nota';
COMMENT ON COLUMN public.clinical_notes.veterinarian_license IS 'Cédula profesional del veterinario';
COMMENT ON COLUMN public.clinical_notes.consultation_reason IS 'Motivo de la consulta';
COMMENT ON COLUMN public.clinical_notes.digital_signature IS 'Firma digital del veterinario (dataURL)';
