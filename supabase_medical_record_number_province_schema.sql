-- =========================================================
-- FOXY VMS - Generación de número de expediente por provincia
-- Formato: EXP-[PROVINCIA]-[BLOQUE_MEDIO]-[SECUENCIA]
-- IMPORTANTE: La secuencia es INDEPENDIENTE por provincia (como las cédulas de Costa Rica)
-- Cada provincia tiene su propia secuencia: EXP-1-0000-0001, EXP-3-0000-0001, etc.
-- Cuando SECUENCIA llega a 9999, se incrementa BLOQUE_MEDIO y SECUENCIA reinicia a 0000
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Primero eliminar el trigger que depende de la función
DROP TRIGGER IF EXISTS trigger_generate_medical_record_number ON public.patients;

-- Luego eliminar la función anterior si existe
DROP FUNCTION IF EXISTS generate_medical_record_number();

-- Crear función para generar número de expediente por provincia
-- La secuencia es INDEPENDIENTE por provincia (como las cédulas de Costa Rica)
-- Formato: EXP-[PROVINCIA]-[BLOQUE_MEDIO]-[SECUENCIA]
-- Cuando SECUENCIA llega a 9999, se incrementa BLOQUE_MEDIO y SECUENCIA reinicia a 0000
CREATE OR REPLACE FUNCTION generate_medical_record_number()
RETURNS TRIGGER AS $$
DECLARE
  owner_province TEXT;
  block_middle INTEGER;
  seq_num INTEGER;
  new_record_number TEXT;
  max_block INTEGER;
  max_seq INTEGER;
BEGIN
  IF NEW.medical_record_number IS NULL THEN
    -- Obtener la provincia del dueño
    SELECT province INTO owner_province
    FROM public.owners
    WHERE id = NEW.owner_id;
    
    -- Si no hay provincia, usar '1' (SAN JOSÉ) por defecto
    IF owner_province IS NULL OR owner_province = '' THEN
      owner_province := '1';
    END IF;
    
    -- Obtener el bloque medio y secuencia máximos existentes PARA ESTA PROVINCIA Y TENANT
    -- Buscar solo en expedientes de la misma provincia Y mismo tenant (secuencia independiente)
    -- Formato esperado: EXP-[PROVINCIA]-[4 dígitos]-[4 dígitos]
    SELECT 
      COALESCE(MAX(CAST(SUBSTRING(medical_record_number FROM 8 FOR 4) AS INTEGER)), 0),
      COALESCE(MAX(CAST(SUBSTRING(medical_record_number FROM 13 FOR 4) AS INTEGER)), 0)
    INTO max_block, max_seq
    FROM public.patients
    WHERE medical_record_number IS NOT NULL
      AND tenant_id = NEW.tenant_id  -- Solo del mismo tenant
      AND medical_record_number LIKE 'EXP-' || owner_province || '-%'  -- Solo esta provincia
      AND medical_record_number ~ '^EXP-[0-9]-[0-9]{4}-[0-9]{4}$';  -- Formato nuevo
    
    -- Inicializar valores
    block_middle := max_block;
    seq_num := max_seq;
    
    -- Incrementar la secuencia
    seq_num := seq_num + 1;
    
    -- Si la secuencia llega a 9999, incrementar el bloque medio y reiniciar secuencia
    IF seq_num > 9999 THEN
      block_middle := block_middle + 1;
      seq_num := 0;  -- Reiniciar a 0000
    END IF;
    
    -- Generar número de expediente: EXP-[PROVINCIA]-[BLOQUE_MEDIO]-[SECUENCIA]
    new_record_number := 'EXP-' || owner_province || '-' || 
                         LPAD(block_middle::TEXT, 4, '0') || '-' || 
                         LPAD(seq_num::TEXT, 4, '0');
    
    -- Verificar que no exista (garantía de unicidad absoluta)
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
    
    NEW.medical_record_number := new_record_number;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recrear trigger para generar número de expediente automáticamente
CREATE TRIGGER trigger_generate_medical_record_number
  BEFORE INSERT ON public.patients
  FOR EACH ROW
  EXECUTE FUNCTION generate_medical_record_number();

-- Actualizar comentario en la columna
COMMENT ON COLUMN public.patients.medical_record_number IS 'Número único de expediente médico por provincia (formato: EXP-[PROVINCIA]-[BLOQUE_MEDIO]-[SECUENCIA]). La secuencia es INDEPENDIENTE por provincia (como las cédulas de Costa Rica). Cuando SECUENCIA llega a 9999, se incrementa BLOQUE_MEDIO y SECUENCIA reinicia a 0000.';
