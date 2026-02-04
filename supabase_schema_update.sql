-- ACTUALIZACIÓN DEL SCHEMA DE INVENTARIO
-- Ejecuta estos comandos en tu base de datos Supabase para agregar los nuevos campos

-- Agregar columna de stock mínimo para alertas
ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS min_stock INTEGER DEFAULT 10;

-- Agregar columna de costo unitario
ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS cost DECIMAL(10,2) DEFAULT 0.00;

-- Comentarios para documentación
COMMENT ON COLUMN inventory.min_stock IS 'Stock mínimo antes de generar alerta';
COMMENT ON COLUMN inventory.cost IS 'Costo unitario de compra del producto';
