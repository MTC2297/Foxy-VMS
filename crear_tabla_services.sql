-- ============================================
-- SCRIPT PARA CREAR LA TABLA DE SERVICIOS
-- ============================================
-- Copia y pega TODO este contenido en el SQL Editor de Supabase
-- y ejecútalo (botón Run o Ctrl+Enter)

-- Paso 1: Eliminar la tabla si existe (opcional, solo si quieres empezar desde cero)
-- DROP TABLE IF EXISTS services CASCADE;

-- Paso 2: Crear la tabla de servicios
CREATE TABLE IF NOT EXISTS public.services (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  duration INTEGER,
  status TEXT DEFAULT 'Activo',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Paso 3: Habilitar Row Level Security
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- Paso 4: Eliminar política existente si existe (evita errores)
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.services;

-- Paso 5: Crear política de acceso (permitir todo para desarrollo)
CREATE POLICY "Permitir todo a usuarios anonimos" 
ON public.services 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Paso 6: Insertar servicios de ejemplo (solo si no existen)
INSERT INTO public.services (name, description, category, price, duration, status) 
VALUES
  ('Consulta General', 'Consulta veterinaria general para evaluación de salud', 'Consulta', 50.00, 30, 'Activo'),
  ('Vacunación', 'Aplicación de vacunas según esquema de vacunación', 'Vacunación', 45.00, 15, 'Activo'),
  ('Cirugía de Esterilización', 'Procedimiento quirúrgico para esterilización', 'Cirugía', 280.00, 120, 'Activo'),
  ('Desparasitación', 'Tratamiento antiparasitario interno y externo', 'Tratamiento', 35.00, 20, 'Activo'),
  ('Limpieza Dental', 'Limpieza profesional de dientes y encías', 'Odontología', 150.00, 60, 'Activo'),
  ('Radiografía', 'Estudio radiológico para diagnóstico', 'Diagnóstico', 80.00, 30, 'Activo'),
  ('Análisis de Sangre', 'Análisis completo de sangre y bioquímica', 'Laboratorio', 120.00, 15, 'Activo'),
  ('Consulta de Urgencia', 'Consulta veterinaria de emergencia', 'Urgencia', 100.00, 45, 'Activo')
ON CONFLICT DO NOTHING;

-- Paso 7: Verificar que la tabla se creó correctamente
-- (Esto mostrará todas las filas si la tabla existe)
SELECT * FROM public.services LIMIT 10;
