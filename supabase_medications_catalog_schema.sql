-- =========================================================
-- Catálogo de Medicamentos Veterinarios
-- =========================================================
-- Este catálogo permite búsqueda rápida y autocompletado
-- de medicamentos comunes en veterinaria con sus principios activos

CREATE TABLE IF NOT EXISTS public.medications_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    active_ingredient TEXT NOT NULL, -- Principio activo principal
    active_ingredients TEXT[], -- Array de todos los principios activos (para combinaciones)
    species TEXT[], -- Especies para las que está indicado
    description TEXT,
    common_brands TEXT[], -- Marcas comerciales comunes
    form TEXT, -- Forma farmacéutica: Tableta, Suspensión, Inyectable, etc.
    typical_dose TEXT, -- Dosis típica (ej: "10mg/kg", "1 tableta cada 12h")
    administration_route TEXT DEFAULT 'Oral', -- Vía común de administración
    indications TEXT[], -- Indicaciones comunes
    contraindications TEXT[], -- Contraindicaciones
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(name, active_ingredient)
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_medications_catalog_name ON public.medications_catalog USING gin(to_tsvector('spanish', name));
CREATE INDEX IF NOT EXISTS idx_medications_catalog_active_ingredient ON public.medications_catalog USING gin(to_tsvector('spanish', active_ingredient));
CREATE INDEX IF NOT EXISTS idx_medications_catalog_ingredients ON public.medications_catalog USING gin(active_ingredients);
CREATE INDEX IF NOT EXISTS idx_medications_catalog_species ON public.medications_catalog USING gin(species);
CREATE INDEX IF NOT EXISTS idx_medications_catalog_active ON public.medications_catalog(is_active) WHERE is_active = true;

-- Comentarios
COMMENT ON TABLE public.medications_catalog IS 'Catálogo de medicamentos veterinarios para búsqueda y autocompletado';
COMMENT ON COLUMN public.medications_catalog.name IS 'Nombre comercial del medicamento';
COMMENT ON COLUMN public.medications_catalog.active_ingredient IS 'Principio activo principal';
COMMENT ON COLUMN public.medications_catalog.active_ingredients IS 'Array de todos los principios activos (para medicamentos combinados)';
COMMENT ON COLUMN public.medications_catalog.species IS 'Array de especies para las que está indicado';
COMMENT ON COLUMN public.medications_catalog.common_brands IS 'Marcas comerciales comunes';

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_medications_catalog_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_medications_catalog_updated_at ON public.medications_catalog;
CREATE TRIGGER trigger_update_medications_catalog_updated_at
    BEFORE UPDATE ON public.medications_catalog
    FOR EACH ROW
    EXECUTE FUNCTION update_medications_catalog_updated_at();

-- RLS
ALTER TABLE public.medications_catalog ENABLE ROW LEVEL SECURITY;

-- Política temporal: acceso público (lectura y escritura) para desarrollo
-- TODO: Cuando implementes autenticación, reemplaza esta política por:
-- CREATE POLICY "Allow all operations for authenticated users" ON public.medications_catalog
--     FOR ALL USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Allow public read access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow public write access" ON public.medications_catalog;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.medications_catalog;
CREATE POLICY "Allow public read access" ON public.medications_catalog
    FOR SELECT
    USING (true);
CREATE POLICY "Allow public write access" ON public.medications_catalog
    FOR INSERT
    WITH CHECK (true);

-- Datos iniciales comunes
INSERT INTO public.medications_catalog (name, active_ingredient, active_ingredients, species, description, common_brands, form, typical_dose, administration_route, indications)
VALUES
    -- Antibióticos
    ('Amoxicilina', 'Amoxicilina', ARRAY['Amoxicilina'], ARRAY['Perro', 'Gato'], 'Antibiótico de amplio espectro', ARRAY['Clamoxyl', 'Amoxicilina'], 'Tableta/Suspensión', '10-20mg/kg cada 12h', 'Oral', ARRAY['Infecciones bacterianas', 'Infecciones respiratorias']),
    ('Cefalexina', 'Cefalexina', ARRAY['Cefalexina'], ARRAY['Perro', 'Gato'], 'Antibiótico cefalosporina', ARRAY['Keflex', 'Cefalexina'], 'Tableta/Cápsula', '10-15mg/kg cada 8-12h', 'Oral', ARRAY['Infecciones de piel', 'Infecciones urinarias']),
    ('Enrofloxacina', 'Enrofloxacina', ARRAY['Enrofloxacina'], ARRAY['Perro', 'Gato'], 'Antibiótico fluoroquinolona', ARRAY['Baytril', 'Enrofloxacina'], 'Tableta/Inyectable', '5mg/kg cada 12h', 'Oral/Inyectable', ARRAY['Infecciones respiratorias', 'Infecciones urinarias']),
    ('Metronidazol', 'Metronidazol', ARRAY['Metronidazol'], ARRAY['Perro', 'Gato'], 'Antibiótico antiparasitario', ARRAY['Flagyl', 'Metronidazol'], 'Tableta', '10-15mg/kg cada 12h', 'Oral', ARRAY['Giardiasis', 'Infecciones anaerobias']),
    
    -- Antiparasitarios
    ('Fenbendazol', 'Fenbendazol', ARRAY['Fenbendazol'], ARRAY['Perro', 'Gato'], 'Antiparasitario de amplio espectro', ARRAY['Panacur', 'Fenbendazol'], 'Tableta/Suspensión', '50mg/kg una vez al día', 'Oral', ARRAY['Nematodos', 'Cestodos']),
    ('Praziquantel', 'Praziquantel', ARRAY['Praziquantel'], ARRAY['Perro', 'Gato'], 'Antiparasitario para cestodos', ARRAY['Droncit', 'Praziquantel'], 'Tableta', '5-10mg/kg una vez', 'Oral', ARRAY['Tenias', 'Cestodos']),
    ('Ivermectina', 'Ivermectina', ARRAY['Ivermectina'], ARRAY['Perro'], 'Antiparasitario de amplio espectro', ARRAY['Ivomec', 'Ivermectina'], 'Inyectable/Tópico', '0.2-0.4mg/kg', 'Subcutánea/Tópica', ARRAY['Sarna', 'Gusanos del corazón']),
    ('Milbemicina', 'Milbemicina oxima', ARRAY['Milbemicina oxima'], ARRAY['Perro', 'Gato'], 'Antiparasitario preventivo', ARRAY['Milbemax', 'Interceptor'], 'Tableta', 'Según peso', 'Oral', ARRAY['Gusanos del corazón', 'Nematodos']),
    
    -- Antiinflamatorios
    ('Meloxicam', 'Meloxicam', ARRAY['Meloxicam'], ARRAY['Perro', 'Gato'], 'Antiinflamatorio no esteroideo', ARRAY['Metacam', 'Meloxicam'], 'Suspensión/Inyectable', '0.1-0.2mg/kg una vez al día', 'Oral/Inyectable', ARRAY['Dolor', 'Inflamación', 'Artritis']),
    ('Carprofeno', 'Carprofeno', ARRAY['Carprofeno'], ARRAY['Perro'], 'AINE para perros', ARRAY['Rimadyl', 'Carprofeno'], 'Tableta', '2-4mg/kg cada 12h', 'Oral', ARRAY['Dolor', 'Inflamación']),
    ('Prednisolona', 'Prednisolona', ARRAY['Prednisolona'], ARRAY['Perro', 'Gato'], 'Corticoesteroide', ARRAY['Prednisolona'], 'Tableta', '0.5-2mg/kg cada 12-24h', 'Oral', ARRAY['Alergias', 'Inflamación', 'Enfermedades autoinmunes']),
    
    -- Analgésicos
    ('Tramadol', 'Tramadol', ARRAY['Tramadol'], ARRAY['Perro', 'Gato'], 'Analgésico opioide', ARRAY['Tramadol'], 'Tableta/Cápsula', '2-5mg/kg cada 8-12h', 'Oral', ARRAY['Dolor moderado a severo']),
    ('Buprenorfina', 'Buprenorfina', ARRAY['Buprenorfina'], ARRAY['Perro', 'Gato'], 'Analgésico opioide', ARRAY['Buprenorfina'], 'Inyectable', '0.01-0.02mg/kg cada 6-8h', 'Subcutánea/Intramuscular', ARRAY['Dolor postoperatorio']),
    
    -- Antihistamínicos
    ('Cetirizina', 'Cetirizina', ARRAY['Cetirizina'], ARRAY['Perro', 'Gato'], 'Antihistamínico', ARRAY['Zyrtec', 'Cetirizina'], 'Tableta', '1mg/kg cada 12h', 'Oral', ARRAY['Alergias', 'Prurito']),
    ('Diphenhidramina', 'Diphenhidramina', ARRAY['Diphenhidramina'], ARRAY['Perro', 'Gato'], 'Antihistamínico', ARRAY['Benadryl', 'Diphenhidramina'], 'Tableta', '2-4mg/kg cada 8h', 'Oral', ARRAY['Alergias', 'Prurito']),
    
    -- Desparasitantes combinados
    ('Drontal Plus', 'Praziquantel + Pirantel + Febantel', ARRAY['Praziquantel', 'Pirantel', 'Febantel'], ARRAY['Perro'], 'Antiparasitario combinado', ARRAY['Drontal Plus'], 'Tableta', 'Según peso', 'Oral', ARRAY['Nematodos', 'Cestodos']),
    ('Milbemax', 'Milbemicina oxima + Praziquantel', ARRAY['Milbemicina oxima', 'Praziquantel'], ARRAY['Perro', 'Gato'], 'Antiparasitario combinado', ARRAY['Milbemax'], 'Tableta', 'Según peso', 'Oral', ARRAY['Nematodos', 'Cestodos', 'Gusanos del corazón'])
ON CONFLICT (name, active_ingredient) DO NOTHING;
