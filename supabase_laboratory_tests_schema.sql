-- =========================================================
-- Tabla de Exámenes Complementarios (Laboratorio y Diagnóstico)
-- =========================================================
-- Esta tabla permite registrar todos los estudios complementarios
-- realizados a los pacientes (hemograma, química, radiografías, etc.)

CREATE TABLE IF NOT EXISTS public.laboratory_tests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    
    -- Tipo de examen
    test_type TEXT NOT NULL, -- 'hemograma', 'quimica_sanguinea', 'urinálisis', 'coproparasitoscopico', 'radiografia', 'ultrasonido', 'serologia', 'endoscopia', 'otro'
    test_name TEXT NOT NULL, -- Nombre específico del examen (ej: "Hemograma completo", "Radiografía de tórax")
    
    -- Fecha y motivo
    test_date DATE NOT NULL DEFAULT CURRENT_DATE,
    requested_date DATE, -- Fecha en que se solicitó el examen
    reason TEXT, -- Motivo por el cual se solicitó el examen
    
    -- Resultados
    results JSONB, -- Resultados estructurados del examen (formato flexible según tipo)
    results_text TEXT, -- Resultados en texto libre (para interpretación o notas)
    interpretation TEXT, -- Interpretación de los resultados por el veterinario
    
    -- Información del laboratorio/clínica
    laboratory_name TEXT, -- Nombre del laboratorio o clínica donde se realizó
    laboratory_contact TEXT, -- Contacto del laboratorio
    performed_by TEXT, -- Nombre del profesional que realizó el examen
    
    -- Archivos adjuntos
    attachments TEXT[], -- URLs de archivos adjuntos (imágenes, PDFs, etc.)
    
    -- Información del veterinario responsable
    veterinarian_id UUID REFERENCES public.staff(id),
    veterinarian_license TEXT, -- Cédula profesional del veterinario que solicitó/interpretó
    
    -- Estado
    status TEXT DEFAULT 'completed', -- 'pending', 'completed', 'cancelled'
    
    -- Notas adicionales
    notes TEXT,
    
    -- Metadatos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_laboratory_tests_patient ON public.laboratory_tests(patient_id);
CREATE INDEX IF NOT EXISTS idx_laboratory_tests_type ON public.laboratory_tests(test_type);
CREATE INDEX IF NOT EXISTS idx_laboratory_tests_date ON public.laboratory_tests(test_date DESC);
CREATE INDEX IF NOT EXISTS idx_laboratory_tests_status ON public.laboratory_tests(status);
CREATE INDEX IF NOT EXISTS idx_laboratory_tests_veterinarian ON public.laboratory_tests(veterinarian_id);

-- Índice GIN para búsqueda en JSONB
CREATE INDEX IF NOT EXISTS idx_laboratory_tests_results ON public.laboratory_tests USING gin(results);

-- Comentarios
COMMENT ON TABLE public.laboratory_tests IS 'Registro de exámenes complementarios realizados a pacientes (laboratorio, imágenes, etc.)';
COMMENT ON COLUMN public.laboratory_tests.test_type IS 'Tipo de examen: hemograma, quimica_sanguinea, urinálisis, coproparasitoscopico, radiografia, ultrasonido, serologia, endoscopia, otro';
COMMENT ON COLUMN public.laboratory_tests.results IS 'Resultados estructurados del examen en formato JSONB (flexible según tipo de examen)';
COMMENT ON COLUMN public.laboratory_tests.attachments IS 'Array de URLs de archivos adjuntos (imágenes, PDFs de resultados, etc.)';

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_laboratory_tests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_laboratory_tests_updated_at ON public.laboratory_tests;
CREATE TRIGGER trigger_update_laboratory_tests_updated_at
    BEFORE UPDATE ON public.laboratory_tests
    FOR EACH ROW
    EXECUTE FUNCTION update_laboratory_tests_updated_at();

-- RLS
ALTER TABLE public.laboratory_tests ENABLE ROW LEVEL SECURITY;

-- Política: acceso público para desarrollo (cambiar cuando se implemente autenticación)
DROP POLICY IF EXISTS "Allow public read access" ON public.laboratory_tests;
DROP POLICY IF EXISTS "Allow public write access" ON public.laboratory_tests;
DROP POLICY IF EXISTS "Allow public update access" ON public.laboratory_tests;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.laboratory_tests;

CREATE POLICY "Allow public read access" ON public.laboratory_tests
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public write access" ON public.laboratory_tests
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access" ON public.laboratory_tests
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow public delete access" ON public.laboratory_tests
    FOR DELETE
    USING (true);
