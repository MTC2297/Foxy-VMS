-- TABLA DE SERVICIOS VETERINARIOS
CREATE TABLE IF NOT EXISTS services (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  duration INTEGER, -- Duración en minutos
  status TEXT DEFAULT 'Activo',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir todo a usuarios anonimos" ON services FOR ALL USING (true) WITH CHECK (true);

-- Insertar algunos servicios de ejemplo (solo si no existen)
INSERT INTO services (name, description, category, price, duration, status) 
SELECT * FROM (VALUES
  ('Consulta General', 'Consulta veterinaria general para evaluación de salud', 'Consulta', 50.00, 30, 'Activo'),
  ('Vacunación', 'Aplicación de vacunas según esquema de vacunación', 'Vacunación', 45.00, 15, 'Activo'),
  ('Cirugía de Esterilización', 'Procedimiento quirúrgico para esterilización', 'Cirugía', 280.00, 120, 'Activo'),
  ('Desparasitación', 'Tratamiento antiparasitario interno y externo', 'Tratamiento', 35.00, 20, 'Activo'),
  ('Limpieza Dental', 'Limpieza profesional de dientes y encías', 'Odontología', 150.00, 60, 'Activo'),
  ('Radiografía', 'Estudio radiológico para diagnóstico', 'Diagnóstico', 80.00, 30, 'Activo'),
  ('Análisis de Sangre', 'Análisis completo de sangre y bioquímica', 'Laboratorio', 120.00, 15, 'Activo'),
  ('Consulta de Urgencia', 'Consulta veterinaria de emergencia', 'Urgencia', 100.00, 45, 'Activo')
) AS v(name, description, category, price, duration, status)
WHERE NOT EXISTS (SELECT 1 FROM services WHERE services.name = v.name);
