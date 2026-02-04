-- =========================================================
-- FOXY VMS - Inventory packaging support (Caja vs Unidad)
-- Ejecuta este script en Supabase SQL Editor
-- Idempotente (IF NOT EXISTS)
-- =========================================================

-- Unidades por caja (ej: 1 caja = 10 tabletas)
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS units_per_box INTEGER DEFAULT 1;

-- Unidades sueltas disponibles (cuando se "abre" una caja)
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS loose_units INTEGER DEFAULT 0;

-- Precio por unidad suelta (opcional). Si es NULL, se calcula como price / units_per_box.
ALTER TABLE public.inventory
ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2);

COMMENT ON COLUMN public.inventory.units_per_box IS 'Cantidad de unidades dentro de 1 caja (solo cuando unit = Caja)';
COMMENT ON COLUMN public.inventory.loose_units IS 'Unidades sueltas disponibles para venta por unidad (solo cuando unit = Caja)';
COMMENT ON COLUMN public.inventory.unit_price IS 'Precio de venta por unidad suelta (si NULL, se calcula como price/units_per_box)';

