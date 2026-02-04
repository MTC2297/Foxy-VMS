-- =========================================================
-- FOXY VMS - Solución permanente para número de expediente médico
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================
-- Este script corrige el trigger que genera números de expediente
-- y limpia registros con formato incorrecto

-- PASO 1: Limpiar registros con formato incorrecto de número de expediente
-- Estos registros causan errores al intentar extraer el número secuencial
DO $$
DECLARE
  bad_record RECORD;
BEGIN
  -- Encontrar y limpiar registros con formato incorrecto
  FOR bad_record IN 
    SELECT id, medical_record_number
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND (
        -- Formato no coincide con EXP-[PROVINCIA]-0000-[SECUENCIA]
        medical_record_number !~ '^EXP-[1-7]-0000-\d{4}$'
        -- O tiene menos de 15 caracteres
        OR LENGTH(medical_record_number) < 15
        -- O el SUBSTRING no puede convertirse a INTEGER
        OR SUBSTRING(medical_record_number FROM 12 FOR 4) !~ '^\d{4}$'
      )
  LOOP
    -- Limpiar el número de expediente para que se regenere correctamente
    UPDATE public.patients
    SET medical_record_number = NULL
    WHERE id = bad_record.id;
    
    RAISE NOTICE 'Limpiado número de expediente incorrecto: % (ID: %)', bad_record.medical_record_number, bad_record.id;
  END LOOP;
END $$;

-- PASO 2: Crear función auxiliar para extraer número secuencial de forma segura
CREATE OR REPLACE FUNCTION extract_sequence_number(record_number TEXT)
RETURNS INTEGER AS $$
BEGIN
  -- Validar formato: EXP-[PROVINCIA]-0000-[SECUENCIA]
  IF record_number IS NULL OR record_number !~ '^EXP-[1-7]-0000-\d{4}$' THEN
    RETURN NULL;
  END IF;
  
  -- Extraer los últimos 4 dígitos (posición 12-15)
  RETURN CAST(SUBSTRING(record_number FROM 12 FOR 4) AS INTEGER);
EXCEPTION
  WHEN OTHERS THEN
    -- Si hay cualquier error, retornar NULL
    RETURN NULL;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- PASO 3: Reemplazar función del trigger con versión mejorada
CREATE OR REPLACE FUNCTION generate_medical_record_number()
RETURNS TRIGGER AS $$
DECLARE
  owner_province TEXT;
  seq_num INTEGER;
  new_record_number TEXT;
  max_seq INTEGER;
  attempt_count INTEGER := 0;
BEGIN
  -- Solo generar si no existe
  IF NEW.medical_record_number IS NOT NULL AND NEW.medical_record_number != '' THEN
    RETURN NEW;
  END IF;
  
  -- Obtener la provincia del dueño
  owner_province := NULL;
  IF NEW.owner_id IS NOT NULL THEN
    SELECT province INTO owner_province
    FROM public.owners
    WHERE id = NEW.owner_id;
  END IF;
  
  -- Default a '1' (San José) si no hay provincia
  IF owner_province IS NULL OR owner_province = '' OR owner_province !~ '^[1-7]$' THEN
    owner_province := '1';
  END IF;
  
  -- Obtener el número máximo existente para esta provincia (GLOBAL, sin importar tenant)
  -- IMPORTANTE: El número de expediente es ÚNICO GLOBALMENTE por provincia
  -- No pueden existir 2 mascotas con el mismo número de expediente en la misma provincia
  SELECT COALESCE(MAX(extract_sequence_number(medical_record_number)), 0)
  INTO max_seq
  FROM public.patients
  WHERE medical_record_number IS NOT NULL
    AND medical_record_number LIKE 'EXP-' || owner_province || '-0000-%'
    AND extract_sequence_number(medical_record_number) IS NOT NULL;
    -- NO filtrar por tenant_id - la secuencia es global por provincia
  
  seq_num := max_seq + 1;
  
  -- Si excede 9999, reiniciar desde 1
  IF seq_num > 9999 THEN
    seq_num := 1;
  END IF;
  
  -- Generar número de expediente
  new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
  
  -- Verificar que no exista GLOBALMENTE (manejar race conditions y duplicados)
  -- IMPORTANTE: El número de expediente es ÚNICO GLOBALMENTE - no puede haber duplicados
  -- incluso entre diferentes veterinarias (tenants)
  WHILE EXISTS (SELECT 1 FROM public.patients WHERE medical_record_number = new_record_number) LOOP
    seq_num := seq_num + 1;
    IF seq_num > 9999 THEN
      seq_num := 1;
    END IF;
    new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
    
    -- Prevenir loops infinitos
    attempt_count := attempt_count + 1;
    IF attempt_count > 10000 THEN
      RAISE EXCEPTION 'No se pudo generar número de expediente único después de 10000 intentos';
    END IF;
  END LOOP;
  
  NEW.medical_record_number := new_record_number;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- En caso de error, asignar un número basado en timestamp para evitar bloqueo
    new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD((EXTRACT(EPOCH FROM NOW())::BIGINT % 10000)::TEXT, 4, '0');
    
    -- Verificar que no exista GLOBALMENTE (el número de expediente es único globalmente)
    WHILE EXISTS (SELECT 1 FROM public.patients WHERE medical_record_number = new_record_number) LOOP
      new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD((EXTRACT(EPOCH FROM NOW())::BIGINT % 10000 + attempt_count)::TEXT, 4, '0');
      attempt_count := attempt_count + 1;
      IF attempt_count > 100 THEN
        RAISE EXCEPTION 'Error crítico al generar número de expediente: %', SQLERRM;
      END IF;
    END LOOP;
    
    NEW.medical_record_number := new_record_number;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- PASO 4: Recrear el trigger
DROP TRIGGER IF EXISTS trigger_generate_medical_record_number ON public.patients;
CREATE TRIGGER trigger_generate_medical_record_number
  BEFORE INSERT ON public.patients
  FOR EACH ROW
  EXECUTE FUNCTION generate_medical_record_number();

-- PASO 5: Regenerar números de expediente para pacientes que no lo tengan
DO $$
DECLARE
  patient_record RECORD;
  owner_province TEXT;
  seq_num INTEGER;
  new_record_number TEXT;
  max_seq INTEGER;
BEGIN
  -- Asignar números de expediente a pacientes que no lo tengan
  FOR patient_record IN 
    SELECT id, owner_id FROM public.patients 
    WHERE medical_record_number IS NULL OR medical_record_number = ''
    ORDER BY created_at
  LOOP
    -- Determinar provincia del dueño
    owner_province := NULL;
    IF patient_record.owner_id IS NOT NULL THEN
      SELECT province INTO owner_province
      FROM public.owners
      WHERE id = patient_record.owner_id;
    END IF;
    
    -- Default a '1' si no hay provincia
    IF owner_province IS NULL OR owner_province = '' OR owner_province !~ '^[1-7]$' THEN
      owner_province := '1';
    END IF;
    
    -- Obtener el número máximo existente usando función segura
    SELECT COALESCE(MAX(extract_sequence_number(medical_record_number)), 0)
    INTO max_seq
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND medical_record_number LIKE 'EXP-' || owner_province || '-0000-%'
      AND extract_sequence_number(medical_record_number) IS NOT NULL;
    
    seq_num := max_seq + 1;
    IF seq_num > 9999 THEN
      seq_num := 1;
    END IF;
    
    new_record_number := 'EXP-' || owner_province || '-0000-' || LPAD(seq_num::TEXT, 4, '0');
    
    -- Verificar que no exista GLOBALMENTE (el número de expediente es único globalmente)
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
    
    RAISE NOTICE 'Asignado número de expediente: % (ID: %)', new_record_number, patient_record.id;
  END LOOP;
END $$;

-- PASO 6: Verificar integridad
DO $$
DECLARE
  invalid_count INTEGER;
  null_count INTEGER;
BEGIN
  -- Contar registros con formato inválido
  SELECT COUNT(*) INTO invalid_count
  FROM public.patients
  WHERE medical_record_number IS NOT NULL
    AND medical_record_number !~ '^EXP-[1-7]-0000-\d{4}$';
  
  -- Contar registros sin número de expediente
  SELECT COUNT(*) INTO null_count
  FROM public.patients
  WHERE medical_record_number IS NULL OR medical_record_number = '';
  
  IF invalid_count > 0 THEN
    RAISE WARNING 'Aún hay % registros con formato inválido de número de expediente', invalid_count;
  END IF;
  
  IF null_count > 0 THEN
    RAISE WARNING 'Aún hay % registros sin número de expediente', null_count;
  END IF;
  
  IF invalid_count = 0 AND null_count = 0 THEN
    RAISE NOTICE '✓ Todos los números de expediente están correctos';
  END IF;
END $$;

-- Verificar que el trigger funciona correctamente
SELECT 
  'Trigger creado correctamente' AS status,
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'trigger_generate_medical_record_number';
