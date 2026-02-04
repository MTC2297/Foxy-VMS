-- =========================================================
-- FOXY VMS - Actualizar números de expediente existentes al nuevo formato
-- Formato antiguo: EXP-YYYY-XXXX
-- Formato nuevo: EXP-[PROVINCIA]-[BLOQUE_MEDIO]-[SECUENCIA]
-- IMPORTANTE: La secuencia es INDEPENDIENTE por provincia (como las cédulas de Costa Rica)
-- Cada provincia tiene su propia secuencia: EXP-1-0000-0001, EXP-3-0000-0001, etc.
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Función temporal para actualizar números de expediente existentes
DO $$
DECLARE
  patient_record RECORD;
  owner_province TEXT;
  block_middle INTEGER;
  seq_num INTEGER;
  new_record_number TEXT;
  max_block INTEGER;
  max_seq INTEGER;
  patients_to_update CURSOR FOR
    SELECT id, owner_id, medical_record_number
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND medical_record_number ~ '^EXP-[0-9]{4}-[0-9]{4}$'  -- Formato antiguo: EXP-YYYY-XXXX
    ORDER BY created_at;
BEGIN
  -- Recorrer todos los pacientes con formato antiguo
  FOR patient_record IN patients_to_update LOOP
    -- Determinar provincia del dueño
    owner_province := NULL;
    
    IF patient_record.owner_id IS NOT NULL THEN
      SELECT province INTO owner_province
      FROM public.owners
      WHERE id = patient_record.owner_id;
    END IF;
    
    -- Si no hay provincia, usar '1' (SAN JOSÉ) por defecto
    IF owner_province IS NULL OR owner_province = '' THEN
      owner_province := '1';
    END IF;
    
    -- Obtener el bloque medio y secuencia máximos existentes PARA ESTA PROVINCIA
    -- Buscar solo en expedientes de la misma provincia (secuencia independiente por provincia)
    SELECT 
      COALESCE(MAX(CAST(SUBSTRING(medical_record_number FROM 8 FOR 4) AS INTEGER)), 0),
      COALESCE(MAX(CAST(SUBSTRING(medical_record_number FROM 13 FOR 4) AS INTEGER)), 0)
    INTO max_block, max_seq
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND medical_record_number LIKE 'EXP-' || owner_province || '-%'  -- Solo esta provincia
      AND medical_record_number ~ '^EXP-[0-9]-[0-9]{4}-[0-9]{4}$';  -- Formato nuevo
    
    -- Inicializar valores
    block_middle := max_block;
    seq_num := max_seq;
    
    -- Incrementar para el siguiente número disponible GLOBAL
    seq_num := seq_num + 1;
    
    -- Si la secuencia llega a 9999, incrementar el bloque medio y reiniciar secuencia
    IF seq_num > 9999 THEN
      block_middle := block_middle + 1;
      seq_num := 0;  -- Reiniciar a 0000
    END IF;
    
    -- Generar nuevo número de expediente
    new_record_number := 'EXP-' || owner_province || '-' || 
                         LPAD(block_middle::TEXT, 4, '0') || '-' || 
                         LPAD(seq_num::TEXT, 4, '0');
    
    -- Verificar que no exista (por si acaso hay conflictos)
    WHILE EXISTS (SELECT 1 FROM public.patients WHERE medical_record_number = new_record_number) LOOP
      seq_num := seq_num + 1;
      IF seq_num > 9999 THEN
        block_middle := block_middle + 1;
        seq_num := 0;
      END IF;
      new_record_number := 'EXP-' || owner_province || '-' || 
                           LPAD(block_middle::TEXT, 4, '0') || '-' || 
                           LPAD(seq_num::TEXT, 4, '0');
    END LOOP;
    
    -- Actualizar el número de expediente del paciente
    UPDATE public.patients
    SET medical_record_number = new_record_number
    WHERE id = patient_record.id;
    
    RAISE NOTICE 'Paciente % actualizado: % -> %', patient_record.id, patient_record.medical_record_number, new_record_number;
  END LOOP;
  
  RAISE NOTICE 'Actualización completada. Todos los números de expediente han sido migrados al nuevo formato.';
END $$;

-- Verificar resultados
SELECT 
  COUNT(*) FILTER (WHERE medical_record_number ~ '^EXP-[0-9]{4}-[0-9]{4}$') as formato_antiguo,
  COUNT(*) FILTER (WHERE medical_record_number ~ '^EXP-[0-9]-[0-9]{4}-[0-9]{4}$') as formato_nuevo,
  COUNT(*) as total_pacientes
FROM public.patients
WHERE medical_record_number IS NOT NULL;
