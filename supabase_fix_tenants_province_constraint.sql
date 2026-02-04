-- =========================================================
-- FOXY VMS - Fix tenants province constraint
-- Este script corrige el constraint de province para permitir NULL
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Eliminar el constraint antiguo
ALTER TABLE public.tenants
  DROP CONSTRAINT IF EXISTS tenants_province_check;

-- Crear nuevo constraint que permite NULL o valores 1-7
ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_province_check 
  CHECK (province IS NULL OR province IN ('1', '2', '3', '4', '5', '6', '7'));

-- Comentario
COMMENT ON CONSTRAINT tenants_province_check ON public.tenants IS 
'Province debe ser NULL o uno de los valores: 1 (San José), 2 (Alajuela), 3 (Cartago), 4 (Heredia), 5 (Guanacaste), 6 (Puntarenas), 7 (Limón)';
