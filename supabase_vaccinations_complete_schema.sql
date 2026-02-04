-- =========================================================
-- FOXY VMS - Registro completo de vacunaciones
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Tabla para registro completo de vacunaciones
CREATE TABLE IF NOT EXISTS public.vaccinations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  vaccine_name TEXT NOT NULL,
  vaccine_type TEXT, -- Ej: Triple, Rabia, etc.
  batch_number TEXT, -- Lote
  dose_number INTEGER, -- Número de dosis (1ra, 2da, refuerzo)
  administration_date DATE NOT NULL,
  administration_route TEXT CHECK (administration_route IN ('Subcutánea', 'Intramuscular', 'Intranasal', 'Oral')),
  administration_site TEXT, -- Sitio de administración
  next_due_date DATE, -- Próxima fecha de refuerzo
  veterinarian_id UUID REFERENCES public.staff(id),
  veterinarian_license TEXT, -- Cédula profesional
  digital_signature TEXT, -- Firma digital del veterinario
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla para registro completo de desparasitaciones
CREATE TABLE IF NOT EXISTS public.deworming (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  active_ingredient TEXT, -- Principio activo
  batch_number TEXT, -- Lote
  administration_date DATE NOT NULL,
  administration_route TEXT CHECK (administration_route IN ('Oral', 'Subcutánea', 'Tópica', 'Inyectable')),
  dose TEXT, -- Dosis administrada
  weight_at_time DECIMAL(5,2), -- Peso al momento de la desparasitación
  next_due_date DATE, -- Próxima fecha de desparasitación
  veterinarian_id UUID REFERENCES public.staff(id),
  veterinarian_license TEXT, -- Cédula profesional
  digital_signature TEXT, -- Firma digital del veterinario
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_vaccinations_patient 
  ON public.vaccinations(patient_id);

CREATE INDEX IF NOT EXISTS idx_vaccinations_date 
  ON public.vaccinations(administration_date);

CREATE INDEX IF NOT EXISTS idx_vaccinations_next_due 
  ON public.vaccinations(next_due_date)
  WHERE next_due_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_deworming_patient 
  ON public.deworming(patient_id);

CREATE INDEX IF NOT EXISTS idx_deworming_date 
  ON public.deworming(administration_date);

CREATE INDEX IF NOT EXISTS idx_deworming_next_due 
  ON public.deworming(next_due_date)
  WHERE next_due_date IS NOT NULL;

-- Habilitar RLS
ALTER TABLE public.vaccinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deworming ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.vaccinations;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.vaccinations
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.deworming;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.deworming
  FOR ALL USING (true) WITH CHECK (true);

-- Comentarios para documentación
COMMENT ON TABLE public.vaccinations IS 'Registro completo de vacunaciones con lotes y firmas';
COMMENT ON TABLE public.deworming IS 'Registro completo de desparasitaciones con lotes y firmas';
COMMENT ON COLUMN public.vaccinations.batch_number IS 'Número de lote de la vacuna';
COMMENT ON COLUMN public.vaccinations.digital_signature IS 'Firma digital del veterinario que administró la vacuna';
COMMENT ON COLUMN public.deworming.batch_number IS 'Número de lote del producto desparasitante';
COMMENT ON COLUMN public.deworming.digital_signature IS 'Firma digital del veterinario que administró la desparasitación';
