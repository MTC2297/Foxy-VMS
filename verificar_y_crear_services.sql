-- ============================================
-- SCRIPT COMPLETO: VERIFICAR Y CREAR TABLA SERVICES
-- ============================================
-- Ejecuta esto en Supabase SQL Editor

-- PASO 1: Verificar si la tabla existe
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'services'
    ) THEN
        RAISE NOTICE 'La tabla services YA EXISTE. Saltando creación.';
    ELSE
        RAISE NOTICE 'La tabla services NO EXISTE. Creándola...';
        
        -- Crear la tabla
        CREATE TABLE public.services (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          category TEXT NOT NULL,
          price DECIMAL(10,2) NOT NULL,
          duration INTEGER,
          status TEXT DEFAULT 'Activo',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        -- Habilitar RLS
        ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

        -- Crear política de acceso
        CREATE POLICY "Permitir todo a usuarios anonimos" 
        ON public.services 
        FOR ALL 
        USING (true) 
        WITH CHECK (true);

        RAISE NOTICE 'Tabla services creada exitosamente.';
    END IF;
END $$;

-- PASO 2: Verificar política RLS
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'services'
        AND policyname = 'Permitir todo a usuarios anonimos'
    ) THEN
        DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.services;
        CREATE POLICY "Permitir todo a usuarios anonimos" 
        ON public.services 
        FOR ALL 
        USING (true) 
        WITH CHECK (true);
        RAISE NOTICE 'Política RLS creada/actualizada.';
    ELSE
        RAISE NOTICE 'Política RLS ya existe.';
    END IF;
END $$;

-- PASO 3: Insertar datos de ejemplo (solo si no existen)
INSERT INTO public.services (name, description, category, price, duration, status) 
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
WHERE NOT EXISTS (SELECT 1 FROM public.services WHERE services.name = v.name);

-- PASO 4: Verificar que todo funciona
SELECT 
    'Tabla creada correctamente' as estado,
    COUNT(*) as total_servicios
FROM public.services;
