-- =========================================================
-- FOXY VMS - Historial médico estructurado del paciente
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Tabla para antecedentes médicos estructurados
CREATE TABLE IF NOT EXISTS public.patient_medical_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  history_type TEXT NOT NULL CHECK (history_type IN (
    'previous_illness',      -- Enfermedad previa
    'surgery',               -- Cirugía anterior
    'current_medication',    -- Medicación actual
    'adverse_reaction',       -- Reacción adversa a fármaco
    'allergy',               -- Alergia
    'other'                  -- Otro
  )),
  description TEXT NOT NULL,
  date_occurred DATE,
  medication_name TEXT, -- Para medicación actual o reacciones adversas
  medication_dose TEXT, -- Para medicación actual
  medication_frequency TEXT, -- Para medicación actual
  adverse_reaction_details TEXT, -- Detalles de reacción adversa
  veterinarian_id UUID REFERENCES public.staff(id),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_medical_history_patient 
  ON public.patient_medical_history(patient_id);

CREATE INDEX IF NOT EXISTS idx_medical_history_type 
  ON public.patient_medical_history(history_type);

CREATE INDEX IF NOT EXISTS idx_medical_history_date 
  ON public.patient_medical_history(date_occurred);

-- Función para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_medical_history_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para updated_at
DROP TRIGGER IF EXISTS trigger_update_medical_history_updated_at ON public.patient_medical_history;
CREATE TRIGGER trigger_update_medical_history_updated_at
  BEFORE UPDATE ON public.patient_medical_history
  FOR EACH ROW
  EXECUTE FUNCTION update_medical_history_updated_at();

-- Habilitar RLS
ALTER TABLE public.patient_medical_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.patient_medical_history;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.patient_medical_history
  FOR ALL USING (true) WITH CHECK (true);

-- Comentarios para documentación
COMMENT ON TABLE public.patient_medical_history IS 'Historial médico estructurado del paciente (enfermedades, cirugías, medicación, reacciones adversas)';
COMMENT ON COLUMN public.patient_medical_history.history_type IS 'Tipo de antecedente médico';
COMMENT ON COLUMN public.patient_medical_history.description IS 'Descripción del antecedente';
COMMENT ON COLUMN public.patient_medical_history.date_occurred IS 'Fecha en que ocurrió el evento médico';
