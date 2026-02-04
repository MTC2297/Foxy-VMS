-- ============================================
-- SCRIPT PARA VERIFICAR QUE LA TABLA EXISTE
-- ============================================
-- Ejecuta esto primero para verificar si la tabla ya existe

-- Verificar si la tabla existe
SELECT 
    table_schema,
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'services'
ORDER BY ordinal_position;

-- Si la tabla existe, deberías ver las columnas:
-- - id (uuid)
-- - name (text)
-- - description (text)
-- - category (text)
-- - price (numeric)
-- - duration (integer)
-- - status (text)
-- - created_at (timestamp with time zone)

-- Si no ves ningún resultado, la tabla NO existe y necesitas ejecutar el script crear_tabla_services.sql
