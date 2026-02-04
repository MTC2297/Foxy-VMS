-- =========================================================
-- FOXY VMS - Inventory Complete Schema
-- Ejecuta este script en Supabase SQL Editor para agregar
-- todas las columnas necesarias para el inventario
-- =========================================================

-- Agregar columna de costo unitario
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS cost DECIMAL(10,2) DEFAULT 0.00;

-- Agregar columna de stock mínimo para alertas
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS min_stock INTEGER DEFAULT 10;

-- Unidades por caja (ej: 1 caja = 10 tabletas)
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS units_per_box INTEGER DEFAULT 1;

-- Unidades sueltas disponibles (cuando se "abre" una caja)
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS loose_units INTEGER DEFAULT 0;

-- Precio por unidad suelta (opcional). Si es NULL, se calcula como price / units_per_box.
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2);

-- Comentarios para documentación
COMMENT ON COLUMN public.inventory.cost IS 'Costo unitario de compra del producto';
COMMENT ON COLUMN public.inventory.min_stock IS 'Stock mínimo antes de generar alerta';
COMMENT ON COLUMN public.inventory.units_per_box IS 'Cantidad de unidades dentro de 1 caja (solo cuando unit = Caja)';
COMMENT ON COLUMN public.inventory.loose_units IS 'Unidades sueltas disponibles para venta por unidad (solo cuando unit = Caja)';
COMMENT ON COLUMN public.inventory.unit_price IS 'Precio de venta por unidad suelta (si NULL, se calcula como price/units_per_box)';

-- Verificar que las columnas se agregaron correctamente
DO $$
BEGIN
    RAISE NOTICE '✅ Columnas agregadas correctamente a la tabla inventory';
    RAISE NOTICE '   - cost: DECIMAL(10,2) DEFAULT 0.00';
    RAISE NOTICE '   - min_stock: INTEGER DEFAULT 10';
    RAISE NOTICE '   - units_per_box: INTEGER DEFAULT 1';
    RAISE NOTICE '   - loose_units: INTEGER DEFAULT 0';
    RAISE NOTICE '   - unit_price: DECIMAL(10,2)';
END $$;
