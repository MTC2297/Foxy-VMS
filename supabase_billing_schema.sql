-- =========================================================
-- FOXY VMS - Billing schema (Facturación)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Facturas (cabecera)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  tax DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  tax_rate DECIMAL(5,4) NOT NULL DEFAULT 0.1500,
  payment_method TEXT NOT NULL DEFAULT 'Efectivo',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Items de factura (detalle)
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('product', 'service')),
  item_ref_id UUID, -- id del inventario o del servicio (opcional)
  item_name TEXT NOT NULL, -- snapshot (por si cambia el nombre luego)
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  line_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS (modo desarrollo: permitir todo)
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.invoices;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.invoice_items;

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.invoices
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.invoice_items
  FOR ALL USING (true) WITH CHECK (true);

