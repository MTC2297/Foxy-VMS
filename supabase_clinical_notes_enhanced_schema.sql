-- =========================================================
-- Actualización del esquema de clinical_notes
-- Agrega campos estructurados para Anamnesis y Diagnóstico
-- =========================================================
-- Este script expande la tabla clinical_notes para incluir
-- campos estructurados JSONB para anamnesis y diagnóstico,
-- complementando el campo vitals existente.

-- Agregar columna para anamnesis estructurada (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'clinical_notes' 
        AND column_name = 'anamnesis'
    ) THEN
        ALTER TABLE public.clinical_notes 
        ADD COLUMN anamnesis JSONB;
        
        COMMENT ON COLUMN public.clinical_notes.anamnesis IS 'Datos estructurados de anamnesis: inicio de signos, evolución, síntomas, alimentación, hábitos, ambiente, viajes';
    END IF;
END $$;

-- Agregar columna para diagnóstico estructurado (si no existe)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'clinical_notes' 
        AND column_name = 'diagnosis'
    ) THEN
        ALTER TABLE public.clinical_notes 
        ADD COLUMN diagnosis JSONB;
        
        COMMENT ON COLUMN public.clinical_notes.diagnosis IS 'Datos estructurados de diagnóstico: presuntivo, diferencial, definitivo';
    END IF;
END $$;

-- Actualizar comentarios de la tabla para documentación
COMMENT ON TABLE public.clinical_notes IS 'Notas clínicas SOAP con campos estructurados para anamnesis, examen físico (vitals), diagnóstico y plan de tratamiento';

-- Nota: Los campos vitals, anamnesis y diagnosis son JSONB, lo que permite:
-- - Flexibilidad para agregar nuevos campos sin modificar el esquema
-- - Consultas eficientes usando operadores JSONB de PostgreSQL
-- - Mantener compatibilidad con registros existentes
