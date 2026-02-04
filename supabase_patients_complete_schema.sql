-- =========================================================
-- FOXY VMS - Completar datos del paciente para historial clínico completo
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Agregar campos faltantes a la tabla patients
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('Macho', 'Hembra', 'Desconocido')),
  ADD COLUMN IF NOT EXISTS birth_date DATE,
  ADD COLUMN IF NOT EXISTS color TEXT,
  ADD COLUMN IF NOT EXISTS reproductive_status TEXT CHECK (reproductive_status IN ('Entero', 'Castrado', 'Esterilizado', 'Desconocido')),
  ADD COLUMN IF NOT EXISTS medical_record_number TEXT;

-- Eliminar índice único si existe (por si hay duplicados que necesitamos limpiar primero)
DROP INDEX IF EXISTS idx_patients_medical_record_number;

-- Limpiar números de expediente duplicados (mantener el primero, limpiar los demás)
DO $$
DECLARE
  dup_record RECORD;
  year_prefix TEXT;
  seq_num INTEGER;
  new_record_number TEXT;
BEGIN
  year_prefix := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  -- Encontrar duplicados y limpiarlos
  FOR dup_record IN 
    SELECT id, medical_record_number, 
           ROW_NUMBER() OVER (PARTITION BY medical_record_number ORDER BY created_at) as rn
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND medical_record_number IN (
        SELECT medical_record_number 
        FROM public.patients 
        WHERE medical_record_number IS NOT NULL
        GROUP BY medical_record_number 
        HAVING COUNT(*) > 1
      )
  LOOP
    -- Si no es el primer registro del grupo, limpiar el número
    IF dup_record.rn > 1 THEN
      UPDATE public.patients
      SET medical_record_number = NULL
      WHERE id = dup_record.id;
    END IF;
  END LOOP;
END $$;

-- Crear índice único para número de expediente médico
CREATE UNIQUE INDEX idx_patients_medical_record_number 
  ON public.patients(medical_record_number) 
  WHERE medical_record_number IS NOT NULL;

-- Generar números de expediente para pacientes existentes que no lo tengan
-- Formato: EXP-[PROVINCIA]-0000-[SECUENCIA] (similar a cédula CR)
DO $$
DECLARE
  patient_record RECORD;
  owner_province TEXT;
  seq_num INTEGER;
  new_record_number TEXT;
BEGIN
  -- Asignar números de expediente a pacientes que no lo tengan
  FOR patient_record IN 
    SELECT id, owner_id FROM public.patients 
    WHERE medical_record_number IS NULL 
    ORDER BY created_at
  LOOP
    -- Determinar provincia del dueño (default '1' si no existe)
    owner_province := NULL;
    IF patient_record.owner_id IS NOT NULL THEN
      SELECT province INTO owner_province
      FROM public.owners
      WHERE id = patient_record.owner_id;
    END IF;
    IF owner_province IS NULL OR owner_province = '' THEN
      owner_province := '1';
    END IF;
    
    -- Obtener el siguiente correlativo por provincia (solo último bloque de 4 dígitos)
    SELECT COALESCE(MAX(CAST(SUBSTRING(medical_record_number FROM 12 FOR 4) AS INTEGER)), 0)
    INTO seq_num
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND medical_record_number LIKE 'EXP-' || owner_province || '-0000-%';
    
    seq_num := seq_num + 1;
    IF seq_num > 9999 THEN
      seq_num := 1;
    END IF;
    
    new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
    
    -- Verificar que no exista antes de asignar
    WHILE EXISTS (SELECT 1 FROM public.patients WHERE medical_record_number = new_record_number) LOOP
      seq_num := seq_num + 1;
      IF seq_num > 9999 THEN
        seq_num := 1;
      END IF;
      new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
    END LOOP;
    
    -- Asignar número de expediente
    UPDATE public.patients
    SET medical_record_number = new_record_number
    WHERE id = patient_record.id;
  END LOOP;
END $$;

-- Crear función para generar automáticamente número de expediente en nuevos pacientes
CREATE OR REPLACE FUNCTION generate_medical_record_number()
RETURNS TRIGGER AS $$
DECLARE
  owner_province TEXT;
  seq_num INTEGER;
  new_record_number TEXT;
BEGIN
  IF NEW.medical_record_number IS NULL THEN
    -- Obtener la provincia del dueño
    SELECT province INTO owner_province
    FROM public.owners
    WHERE id = NEW.owner_id;
    IF owner_province IS NULL OR owner_province = '' THEN
      owner_province := '1';
    END IF;
    
    -- Obtener el número máximo existente para esta provincia
    SELECT COALESCE(MAX(CAST(SUBSTRING(medical_record_number FROM 12 FOR 4) AS INTEGER)), 0)
    INTO seq_num
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND medical_record_number LIKE 'EXP-' || owner_province || '-0000-%';
    
    seq_num := seq_num + 1;
    IF seq_num > 9999 THEN
      seq_num := 1;
    END IF;
    
    new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
    
    -- Verificar que no exista (por si acaso hay race conditions)
    WHILE EXISTS (SELECT 1 FROM public.patients WHERE medical_record_number = new_record_number) LOOP
      seq_num := seq_num + 1;
      IF seq_num > 9999 THEN
        seq_num := 1;
      END IF;
      new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
    END LOOP;
    
    NEW.medical_record_number := new_record_number;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Crear trigger para generar número de expediente automáticamente
DROP TRIGGER IF EXISTS trigger_generate_medical_record_number ON public.patients;
CREATE TRIGGER trigger_generate_medical_record_number
  BEFORE INSERT ON public.patients
  FOR EACH ROW
  EXECUTE FUNCTION generate_medical_record_number();

-- Comentarios en las columnas para documentación
COMMENT ON COLUMN public.patients.gender IS 'Sexo de la mascota: Macho, Hembra o Desconocido';
COMMENT ON COLUMN public.patients.birth_date IS 'Fecha de nacimiento de la mascota';
COMMENT ON COLUMN public.patients.color IS 'Color y señas particulares de la mascota';
COMMENT ON COLUMN public.patients.reproductive_status IS 'Estado reproductivo: Entero, Castrado, Esterilizado o Desconocido';
COMMENT ON COLUMN public.patients.medical_record_number IS 'Número único de expediente médico (formato: EXP-[PROVINCIA]-0000-[SECUENCIA])';
