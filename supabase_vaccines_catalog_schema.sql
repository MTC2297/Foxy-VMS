-- =========================================================
-- Catálogo de Vacunas Veterinarias
-- =========================================================
-- Este catálogo permite búsqueda rápida y autocompletado
-- de vacunas comunes en veterinaria

CREATE TABLE IF NOT EXISTS public.vaccines_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    vaccine_type TEXT NOT NULL, -- Ej: Polivalente, Monovalente, etc.
    species TEXT[], -- Especies para las que está indicada: ['Perro', 'Gato', 'Ave']
    description TEXT,
    common_brands TEXT[], -- Marcas comerciales comunes
    administration_route TEXT DEFAULT 'Subcutánea', -- Vía común de administración
    typical_dose TEXT, -- Dosis típica (ej: "1ml", "0.5ml")
    frequency_days INTEGER, -- Días entre dosis (ej: 21 para refuerzos)
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(name, vaccine_type)
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_vaccines_catalog_name ON public.vaccines_catalog USING gin(to_tsvector('spanish', name));
CREATE INDEX IF NOT EXISTS idx_vaccines_catalog_type ON public.vaccines_catalog(vaccine_type);
CREATE INDEX IF NOT EXISTS idx_vaccines_catalog_species ON public.vaccines_catalog USING gin(species);
CREATE INDEX IF NOT EXISTS idx_vaccines_catalog_active ON public.vaccines_catalog(is_active) WHERE is_active = true;

-- Comentarios
COMMENT ON TABLE public.vaccines_catalog IS 'Catálogo de vacunas veterinarias para búsqueda y autocompletado';
COMMENT ON COLUMN public.vaccines_catalog.name IS 'Nombre de la vacuna (ej: Triple Felina, Rabia, DHPP)';
COMMENT ON COLUMN public.vaccines_catalog.vaccine_type IS 'Tipo de vacuna (Polivalente, Monovalente, etc.)';
COMMENT ON COLUMN public.vaccines_catalog.species IS 'Array de especies para las que está indicada';
COMMENT ON COLUMN public.vaccines_catalog.common_brands IS 'Marcas comerciales comunes de esta vacuna';

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_vaccines_catalog_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_vaccines_catalog_updated_at ON public.vaccines_catalog;
CREATE TRIGGER trigger_update_vaccines_catalog_updated_at
    BEFORE UPDATE ON public.vaccines_catalog
    FOR EACH ROW
    EXECUTE FUNCTION update_vaccines_catalog_updated_at();

-- RLS
ALTER TABLE public.vaccines_catalog ENABLE ROW LEVEL SECURITY;

-- Política temporal: acceso público (lectura y escritura) para desarrollo
-- TODO: Cuando implementes autenticación, reemplaza esta política por:
-- CREATE POLICY "Allow all operations for authenticated users" ON public.vaccines_catalog
--     FOR ALL USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Allow public read access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow public write access" ON public.vaccines_catalog;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.vaccines_catalog;
CREATE POLICY "Allow public read access" ON public.vaccines_catalog
    FOR SELECT
    USING (true);
CREATE POLICY "Allow public write access" ON public.vaccines_catalog
    FOR INSERT
    WITH CHECK (true);

-- Datos iniciales comunes
INSERT INTO public.vaccines_catalog (name, vaccine_type, species, description, common_brands, administration_route, typical_dose, frequency_days)
VALUES
    -- Vacunas para Perros
    ('DHPP', 'Polivalente', ARRAY['Perro'], 'Distemper, Hepatitis, Parvovirus, Parainfluenza', ARRAY['Nobivac DHPP', 'Vanguard Plus'], 'Subcutánea', '1ml', 21),
    ('Rabia', 'Monovalente', ARRAY['Perro', 'Gato'], 'Vacuna antirrábica', ARRAY['Nobivac Rabia', 'Rabisin'], 'Subcutánea', '1ml', 365),
    ('Bordetella', 'Monovalente', ARRAY['Perro'], 'Tos de las perreras', ARRAY['Nobivac KC', 'Bronchi-Shield'], 'Intranasal', '0.5ml', 365),
    ('Leishmania', 'Monovalente', ARRAY['Perro'], 'Leishmaniosis canina', ARRAY['Letifend', 'CaniLeish'], 'Subcutánea', '1ml', 365),
    ('Lyme', 'Monovalente', ARRAY['Perro'], 'Enfermedad de Lyme', ARRAY['Nobivac Lyme'], 'Subcutánea', '1ml', 365),
    
    -- Vacunas para Gatos
    ('Triple Felina', 'Polivalente', ARRAY['Gato'], 'Panleucopenia, Calicivirus, Rinotraqueitis', ARRAY['Nobivac Tricat', 'Felocell CVR'], 'Subcutánea', '1ml', 21),
    ('Leucemia Felina', 'Monovalente', ARRAY['Gato'], 'Virus de la leucemia felina', ARRAY['Nobivac FeLV', 'Purevax FeLV'], 'Subcutánea', '1ml', 365),
    ('Rabia Felina', 'Monovalente', ARRAY['Gato'], 'Vacuna antirrábica para gatos', ARRAY['Nobivac Rabia', 'Rabisin'], 'Subcutánea', '1ml', 365),
    ('PIF', 'Monovalente', ARRAY['Gato'], 'Peritonitis Infecciosa Felina', ARRAY['Primucell FIP'], 'Intranasal', '0.2ml', 365),
    
    -- Vacunas para Aves
    ('Newcastle', 'Monovalente', ARRAY['Ave'], 'Enfermedad de Newcastle', ARRAY['Nobilis ND'], 'Subcutánea', '0.5ml', 90),
    ('Bronquitis Infecciosa', 'Monovalente', ARRAY['Ave'], 'Bronquitis infecciosa aviar', ARRAY['Nobilis IB'], 'Subcutánea', '0.5ml', 90),
    
    -- Vacunas para Conejos
    ('Mixomatosis', 'Monovalente', ARRAY['Conejo'], 'Mixomatosis en conejos', ARRAY['Nobivac Myxo'], 'Subcutánea', '0.5ml', 180),
    ('RHD', 'Monovalente', ARRAY['Conejo'], 'Enfermedad hemorrágica del conejo', ARRAY['Nobivac RHD'], 'Subcutánea', '0.5ml', 180)
ON CONFLICT (name, vaccine_type) DO NOTHING;
