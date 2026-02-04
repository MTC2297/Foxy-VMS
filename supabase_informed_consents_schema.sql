-- =========================================================
-- Tabla de Consentimientos Informados
-- =========================================================
-- Esta tabla permite registrar consentimientos informados
-- para procedimientos quirúrgicos, anestesia, eutanasia, etc.

CREATE TABLE IF NOT EXISTS public.informed_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    
    -- Tipo de consentimiento
    consent_type TEXT NOT NULL, -- 'surgery', 'anesthesia', 'euthanasia', 'risky_procedure', 'other'
    procedure_name TEXT NOT NULL, -- Nombre del procedimiento para el cual se solicita consentimiento
    
    -- Información del procedimiento
    procedure_description TEXT, -- Descripción detallada del procedimiento
    risks TEXT, -- Riesgos asociados al procedimiento
    benefits TEXT, -- Beneficios esperados
    alternatives TEXT, -- Alternativas al procedimiento propuesto
    
    -- Información del propietario/tutor
    owner_name TEXT NOT NULL, -- Nombre del propietario que firma
    owner_relationship TEXT DEFAULT 'owner', -- 'owner', 'authorized_person', 'guardian'
    owner_id_number TEXT, -- Número de identificación del propietario
    owner_phone TEXT, -- Teléfono de contacto
    owner_email TEXT, -- Email de contacto
    
    -- Firma digital
    owner_signature TEXT, -- Firma digital del propietario (base64 o URL)
    signature_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(), -- Fecha y hora de la firma
    
    -- Información del veterinario
    veterinarian_id UUID REFERENCES public.staff(id), -- Veterinario que explica el procedimiento
    veterinarian_license TEXT, -- Cédula profesional del veterinario
    veterinarian_signature TEXT, -- Firma digital del veterinario (base64 o URL)
    
    -- Testigos (opcional)
    witness1_name TEXT, -- Nombre del primer testigo
    witness1_signature TEXT, -- Firma del primer testigo
    witness2_name TEXT, -- Nombre del segundo testigo
    witness2_signature TEXT, -- Firma del segundo testigo
    
    -- Estado y vinculación
    status TEXT DEFAULT 'signed', -- 'draft', 'signed', 'revoked', 'expired'
    linked_procedure_id UUID, -- ID del procedimiento quirúrgico relacionado (si aplica)
    linked_surgery_id UUID REFERENCES public.surgical_procedures(id), -- Referencia directa a cirugía
    
    -- Fechas importantes
    consent_date DATE NOT NULL DEFAULT CURRENT_DATE, -- Fecha del consentimiento
    expiration_date DATE, -- Fecha de expiración (si aplica)
    revocation_date DATE, -- Fecha de revocación (si fue revocado)
    revocation_reason TEXT, -- Razón de la revocación
    
    -- Documento adjunto
    document_url TEXT, -- URL del documento PDF del consentimiento (si se genera)
    
    -- Notas adicionales
    notes TEXT,
    
    -- Metadatos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_informed_consents_patient ON public.informed_consents(patient_id);
CREATE INDEX IF NOT EXISTS idx_informed_consents_type ON public.informed_consents(consent_type);
CREATE INDEX IF NOT EXISTS idx_informed_consents_date ON public.informed_consents(consent_date DESC);
CREATE INDEX IF NOT EXISTS idx_informed_consents_status ON public.informed_consents(status);
CREATE INDEX IF NOT EXISTS idx_informed_consents_veterinarian ON public.informed_consents(veterinarian_id);
CREATE INDEX IF NOT EXISTS idx_informed_consents_surgery ON public.informed_consents(linked_surgery_id);

-- Comentarios
COMMENT ON TABLE public.informed_consents IS 'Registro de consentimientos informados para procedimientos veterinarios';
COMMENT ON COLUMN public.informed_consents.consent_type IS 'Tipo de consentimiento: surgery, anesthesia, euthanasia, risky_procedure, other';
COMMENT ON COLUMN public.informed_consents.owner_signature IS 'Firma digital del propietario (formato base64 o URL)';
COMMENT ON COLUMN public.informed_consents.veterinarian_signature IS 'Firma digital del veterinario (formato base64 o URL)';
COMMENT ON COLUMN public.informed_consents.linked_surgery_id IS 'Referencia al procedimiento quirúrgico relacionado';

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_informed_consents_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_informed_consents_updated_at ON public.informed_consents;
CREATE TRIGGER trigger_update_informed_consents_updated_at
    BEFORE UPDATE ON public.informed_consents
    FOR EACH ROW
    EXECUTE FUNCTION update_informed_consents_updated_at();

-- RLS
ALTER TABLE public.informed_consents ENABLE ROW LEVEL SECURITY;

-- Política: acceso público para desarrollo (cambiar cuando se implemente autenticación)
DROP POLICY IF EXISTS "Allow public read access" ON public.informed_consents;
DROP POLICY IF EXISTS "Allow public write access" ON public.informed_consents;
DROP POLICY IF EXISTS "Allow public update access" ON public.informed_consents;
DROP POLICY IF EXISTS "Allow public delete access" ON public.informed_consents;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.informed_consents;

CREATE POLICY "Allow public read access" ON public.informed_consents
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public write access" ON public.informed_consents
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access" ON public.informed_consents
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow public delete access" ON public.informed_consents
    FOR DELETE
    USING (true);
