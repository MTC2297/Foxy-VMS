-- =========================================================
-- FOXY VMS - Sales schema (Ventas)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Tabla de Ventas (registro de todas las ventas realizadas)
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
  sale_time TIME NOT NULL DEFAULT CURRENT_TIME,
  invoice_number TEXT NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  tax DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  payment_method TEXT NOT NULL DEFAULT 'Efectivo',
  items_count INTEGER NOT NULL DEFAULT 0, -- Cantidad de items vendidos
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_sales_date ON public.sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_patient ON public.sales(patient_id);
CREATE INDEX IF NOT EXISTS idx_sales_invoice ON public.sales(invoice_id);

-- RLS (modo desarrollo: permitir todo)
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.sales;

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.sales
  FOR ALL USING (true) WITH CHECK (true);

COMMENT ON TABLE public.sales IS 'Registro de todas las ventas realizadas (conectado con facturas)';
COMMENT ON COLUMN public.sales.invoice_id IS 'Referencia a la factura que generó esta venta';
COMMENT ON COLUMN public.sales.items_count IS 'Cantidad total de items vendidos en esta venta';
