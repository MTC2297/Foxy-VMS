-- =========================================================
-- Tabla de Procedimientos Quirúrgicos
-- =========================================================
-- Esta tabla permite registrar todos los procedimientos quirúrgicos
-- realizados a los pacientes, incluyendo protocolo anestésico,
-- monitoreo, hallazgos y manejo postoperatorio

CREATE TABLE IF NOT EXISTS public.surgical_procedures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    
    -- Información del procedimiento
    procedure_name TEXT NOT NULL, -- Nombre del procedimiento quirúrgico
    procedure_type TEXT NOT NULL, -- 'elective', 'emergency', 'diagnostic', 'therapeutic', 'other'
    procedure_date DATE NOT NULL DEFAULT CURRENT_DATE,
    procedure_time TIME, -- Hora del procedimiento
    duration_minutes INTEGER, -- Duración en minutos
    
    -- Protocolo anestésico
    anesthetic_protocol TEXT, -- Protocolo anestésico utilizado
    pre_anesthetic_medication TEXT, -- Medicación pre-anestésica
    induction_agent TEXT, -- Agente de inducción
    maintenance_agent TEXT, -- Agente de mantenimiento
    anesthetic_duration_minutes INTEGER, -- Duración de la anestesia
    
    -- Monitoreo durante cirugía
    monitoring_data JSONB, -- Datos de monitoreo (FC, FR, temperatura, presión, etc.)
    monitoring_notes TEXT, -- Notas sobre el monitoreo
    
    -- Hallazgos quirúrgicos
    surgical_findings TEXT, -- Hallazgos durante la cirugía
    complications TEXT, -- Complicaciones durante o después del procedimiento
    blood_loss_ml INTEGER, -- Pérdida de sangre estimada en ml
    
    -- Manejo postoperatorio
    post_op_medication TEXT, -- Medicación postoperatoria
    post_op_instructions TEXT, -- Instrucciones postoperatorias
    recovery_time_minutes INTEGER, -- Tiempo de recuperación
    
    -- Información del equipo quirúrgico
    surgeon_id UUID REFERENCES public.staff(id), -- Cirujano principal
    surgeon_license TEXT, -- Cédula profesional del cirujano
    assistant_id UUID REFERENCES public.staff(id), -- Asistente quirúrgico
    anesthetist_id UUID REFERENCES public.staff(id), -- Anestesiólogo
    
    -- Consentimiento informado
    informed_consent_id UUID, -- Referencia al consentimiento informado (si existe tabla)
    consent_signed BOOLEAN DEFAULT false, -- Si el consentimiento fue firmado
    
    -- Archivos adjuntos
    attachments TEXT[], -- URLs de archivos adjuntos (fotos, videos, etc.)
    
    -- Estado y seguimiento
    status TEXT DEFAULT 'completed', -- 'scheduled', 'in_progress', 'completed', 'cancelled'
    follow_up_date DATE, -- Fecha de seguimiento postoperatorio
    follow_up_notes TEXT, -- Notas del seguimiento
    
    -- Notas adicionales
    notes TEXT,
    
    -- Metadatos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_surgical_procedures_patient ON public.surgical_procedures(patient_id);
CREATE INDEX IF NOT EXISTS idx_surgical_procedures_date ON public.surgical_procedures(procedure_date DESC);
CREATE INDEX IF NOT EXISTS idx_surgical_procedures_type ON public.surgical_procedures(procedure_type);
CREATE INDEX IF NOT EXISTS idx_surgical_procedures_status ON public.surgical_procedures(status);
CREATE INDEX IF NOT EXISTS idx_surgical_procedures_surgeon ON public.surgical_procedures(surgeon_id);

-- Índice GIN para búsqueda en JSONB
CREATE INDEX IF NOT EXISTS idx_surgical_procedures_monitoring ON public.surgical_procedures USING gin(monitoring_data);

-- Comentarios
COMMENT ON TABLE public.surgical_procedures IS 'Registro de procedimientos quirúrgicos realizados a pacientes';
COMMENT ON COLUMN public.surgical_procedures.procedure_type IS 'Tipo de procedimiento: elective, emergency, diagnostic, therapeutic, other';
COMMENT ON COLUMN public.surgical_procedures.monitoring_data IS 'Datos de monitoreo durante la cirugía en formato JSONB (FC, FR, temperatura, presión, etc.)';
COMMENT ON COLUMN public.surgical_procedures.attachments IS 'Array de URLs de archivos adjuntos (fotos del procedimiento, videos, etc.)';

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_surgical_procedures_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_surgical_procedures_updated_at ON public.surgical_procedures;
CREATE TRIGGER trigger_update_surgical_procedures_updated_at
    BEFORE UPDATE ON public.surgical_procedures
    FOR EACH ROW
    EXECUTE FUNCTION update_surgical_procedures_updated_at();

-- RLS
ALTER TABLE public.surgical_procedures ENABLE ROW LEVEL SECURITY;

-- Política: acceso público para desarrollo (cambiar cuando se implemente autenticación)
DROP POLICY IF EXISTS "Allow public read access" ON public.surgical_procedures;
DROP POLICY IF EXISTS "Allow public write access" ON public.surgical_procedures;
DROP POLICY IF EXISTS "Allow public update access" ON public.surgical_procedures;
DROP POLICY IF EXISTS "Allow public delete access" ON public.surgical_procedures;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.surgical_procedures;

CREATE POLICY "Allow public read access" ON public.surgical_procedures
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public write access" ON public.surgical_procedures
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access" ON public.surgical_procedures
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow public delete access" ON public.surgical_procedures
    FOR DELETE
    USING (true);
