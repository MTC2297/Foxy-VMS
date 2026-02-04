-- =========================================================
-- Script para poblar los catálogos de vacunas y medicamentos
-- Ejecuta este script en Supabase SQL Editor si los catálogos están vacíos
-- =========================================================

-- Verificar si las tablas existen y tienen datos
SELECT 'vaccines_catalog' as tabla, COUNT(*) as registros FROM public.vaccines_catalog
UNION ALL
SELECT 'medications_catalog' as tabla, COUNT(*) as registros FROM public.medications_catalog;

-- =========================================================
-- POBLAR CATÁLOGO DE VACUNAS
-- =========================================================

INSERT INTO public.vaccines_catalog (name, vaccine_type, species, description, common_brands, administration_route, typical_dose, frequency_days, is_active)
VALUES
    -- Vacunas para Perros
    ('DHPP', 'Polivalente', ARRAY['Perro'], 'Distemper, Hepatitis, Parvovirus, Parainfluenza', ARRAY['Nobivac DHPP', 'Vanguard Plus'], 'Subcutánea', '1ml', 21, true),
    ('Rabia', 'Monovalente', ARRAY['Perro', 'Gato'], 'Vacuna antirrábica', ARRAY['Nobivac Rabia', 'Rabisin'], 'Subcutánea', '1ml', 365, true),
    ('Bordetella', 'Monovalente', ARRAY['Perro'], 'Tos de las perreras', ARRAY['Nobivac KC', 'Bronchi-Shield'], 'Intranasal', '0.5ml', 365, true),
    ('Leishmania', 'Monovalente', ARRAY['Perro'], 'Leishmaniosis canina', ARRAY['Letifend', 'CaniLeish'], 'Subcutánea', '1ml', 365, true),
    ('Lyme', 'Monovalente', ARRAY['Perro'], 'Enfermedad de Lyme', ARRAY['Nobivac Lyme'], 'Subcutánea', '1ml', 365, true),
    
    -- Vacunas para Gatos
    ('Triple Felina', 'Polivalente', ARRAY['Gato'], 'Panleucopenia, Calicivirus, Rinotraqueitis', ARRAY['Nobivac Tricat', 'Felocell CVR'], 'Subcutánea', '1ml', 21, true),
    ('Leucemia Felina', 'Monovalente', ARRAY['Gato'], 'Virus de la leucemia felina', ARRAY['Nobivac FeLV', 'Purevax FeLV'], 'Subcutánea', '1ml', 365, true),
    ('Rabia Felina', 'Monovalente', ARRAY['Gato'], 'Vacuna antirrábica para gatos', ARRAY['Nobivac Rabia', 'Rabisin'], 'Subcutánea', '1ml', 365, true),
    ('PIF', 'Monovalente', ARRAY['Gato'], 'Peritonitis Infecciosa Felina', ARRAY['Primucell FIP'], 'Intranasal', '0.2ml', 365, true),
    
    -- Vacunas para Aves
    ('Newcastle', 'Monovalente', ARRAY['Ave'], 'Enfermedad de Newcastle', ARRAY['Nobilis ND'], 'Subcutánea', '0.5ml', 90, true),
    ('Bronquitis Infecciosa', 'Monovalente', ARRAY['Ave'], 'Bronquitis infecciosa aviar', ARRAY['Nobilis IB'], 'Subcutánea', '0.5ml', 90, true),
    
    -- Vacunas para Conejos
    ('Mixomatosis', 'Monovalente', ARRAY['Conejo'], 'Mixomatosis en conejos', ARRAY['Nobivac Myxo'], 'Subcutánea', '0.5ml', 180, true),
    ('RHD', 'Monovalente', ARRAY['Conejo'], 'Enfermedad hemorrágica del conejo', ARRAY['Nobivac RHD'], 'Subcutánea', '0.5ml', 180, true)
ON CONFLICT (name, vaccine_type) DO NOTHING;

-- =========================================================
-- POBLAR CATÁLOGO DE MEDICAMENTOS
-- =========================================================

INSERT INTO public.medications_catalog (name, active_ingredient, active_ingredients, species, description, common_brands, form, typical_dose, administration_route, indications, is_active)
VALUES
    -- Antibióticos
    ('Amoxicilina', 'Amoxicilina', ARRAY['Amoxicilina'], ARRAY['Perro', 'Gato'], 'Antibiótico de amplio espectro', ARRAY['Clamoxyl', 'Amoxicilina'], 'Tableta/Suspensión', '10-20mg/kg cada 12h', 'Oral', ARRAY['Infecciones bacterianas', 'Infecciones respiratorias'], true),
    ('Cefalexina', 'Cefalexina', ARRAY['Cefalexina'], ARRAY['Perro', 'Gato'], 'Antibiótico cefalosporina', ARRAY['Keflex', 'Cefalexina'], 'Tableta/Cápsula', '10-15mg/kg cada 8-12h', 'Oral', ARRAY['Infecciones de piel', 'Infecciones urinarias'], true),
    ('Enrofloxacina', 'Enrofloxacina', ARRAY['Enrofloxacina'], ARRAY['Perro', 'Gato'], 'Antibiótico fluoroquinolona', ARRAY['Baytril', 'Enrofloxacina'], 'Tableta/Inyectable', '5mg/kg cada 12h', 'Oral/Inyectable', ARRAY['Infecciones respiratorias', 'Infecciones urinarias'], true),
    ('Metronidazol', 'Metronidazol', ARRAY['Metronidazol'], ARRAY['Perro', 'Gato'], 'Antibiótico antiparasitario', ARRAY['Flagyl', 'Metronidazol'], 'Tableta', '10-15mg/kg cada 12h', 'Oral', ARRAY['Giardiasis', 'Infecciones anaerobias'], true),
    
    -- Antiparasitarios
    ('Fenbendazol', 'Fenbendazol', ARRAY['Fenbendazol'], ARRAY['Perro', 'Gato'], 'Antiparasitario de amplio espectro', ARRAY['Panacur', 'Fenbendazol'], 'Tableta/Suspensión', '50mg/kg una vez al día', 'Oral', ARRAY['Nematodos', 'Cestodos'], true),
    ('Praziquantel', 'Praziquantel', ARRAY['Praziquantel'], ARRAY['Perro', 'Gato'], 'Antiparasitario para cestodos', ARRAY['Droncit', 'Praziquantel'], 'Tableta', '5-10mg/kg una vez', 'Oral', ARRAY['Tenias', 'Cestodos'], true),
    ('Ivermectina', 'Ivermectina', ARRAY['Ivermectina'], ARRAY['Perro'], 'Antiparasitario de amplio espectro', ARRAY['Ivomec', 'Ivermectina'], 'Inyectable/Tópico', '0.2-0.4mg/kg', 'Subcutánea/Tópica', ARRAY['Sarna', 'Gusanos del corazón'], true),
    ('Milbemicina', 'Milbemicina oxima', ARRAY['Milbemicina oxima'], ARRAY['Perro', 'Gato'], 'Antiparasitario preventivo', ARRAY['Milbemax', 'Interceptor'], 'Tableta', 'Según peso', 'Oral', ARRAY['Gusanos del corazón', 'Nematodos'], true),
    
    -- Antiinflamatorios
    ('Meloxicam', 'Meloxicam', ARRAY['Meloxicam'], ARRAY['Perro', 'Gato'], 'Antiinflamatorio no esteroideo', ARRAY['Metacam', 'Meloxicam'], 'Suspensión/Inyectable', '0.1-0.2mg/kg una vez al día', 'Oral/Inyectable', ARRAY['Dolor', 'Inflamación', 'Artritis'], true),
    ('Carprofeno', 'Carprofeno', ARRAY['Carprofeno'], ARRAY['Perro'], 'AINE para perros', ARRAY['Rimadyl', 'Carprofeno'], 'Tableta', '2-4mg/kg cada 12h', 'Oral', ARRAY['Dolor', 'Inflamación'], true),
    ('Prednisolona', 'Prednisolona', ARRAY['Prednisolona'], ARRAY['Perro', 'Gato'], 'Corticoesteroide', ARRAY['Prednisolona'], 'Tableta', '0.5-2mg/kg cada 12-24h', 'Oral', ARRAY['Alergias', 'Inflamación', 'Enfermedades autoinmunes'], true),
    
    -- Analgésicos
    ('Tramadol', 'Tramadol', ARRAY['Tramadol'], ARRAY['Perro', 'Gato'], 'Analgésico opioide', ARRAY['Tramadol'], 'Tableta/Cápsula', '2-5mg/kg cada 8-12h', 'Oral', ARRAY['Dolor moderado a severo'], true),
    ('Buprenorfina', 'Buprenorfina', ARRAY['Buprenorfina'], ARRAY['Perro', 'Gato'], 'Analgésico opioide', ARRAY['Buprenorfina'], 'Inyectable', '0.01-0.02mg/kg cada 6-8h', 'Subcutánea/Intramuscular', ARRAY['Dolor postoperatorio'], true),
    
    -- Antihistamínicos
    ('Cetirizina', 'Cetirizina', ARRAY['Cetirizina'], ARRAY['Perro', 'Gato'], 'Antihistamínico', ARRAY['Zyrtec', 'Cetirizina'], 'Tableta', '1mg/kg cada 12h', 'Oral', ARRAY['Alergias', 'Prurito'], true),
    ('Diphenhidramina', 'Diphenhidramina', ARRAY['Diphenhidramina'], ARRAY['Perro', 'Gato'], 'Antihistamínico', ARRAY['Benadryl', 'Diphenhidramina'], 'Tableta', '2-4mg/kg cada 8h', 'Oral', ARRAY['Alergias', 'Prurito'], true),
    
    -- Desparasitantes combinados
    ('Drontal Plus', 'Praziquantel + Pirantel + Febantel', ARRAY['Praziquantel', 'Pirantel', 'Febantel'], ARRAY['Perro'], 'Antiparasitario combinado', ARRAY['Drontal Plus'], 'Tableta', 'Según peso', 'Oral', ARRAY['Nematodos', 'Cestodos'], true),
    ('Milbemax', 'Milbemicina oxima + Praziquantel', ARRAY['Milbemicina oxima', 'Praziquantel'], ARRAY['Perro', 'Gato'], 'Antiparasitario combinado', ARRAY['Milbemax'], 'Tableta', 'Según peso', 'Oral', ARRAY['Nematodos', 'Cestodos', 'Gusanos del corazón'], true)
ON CONFLICT (name, active_ingredient) DO NOTHING;

-- Verificar que los datos se insertaron correctamente
SELECT 'vaccines_catalog' as tabla, COUNT(*) as registros FROM public.vaccines_catalog WHERE is_active = true
UNION ALL
SELECT 'medications_catalog' as tabla, COUNT(*) as registros FROM public.medications_catalog WHERE is_active = true;
