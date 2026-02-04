-- =========================================================
-- FOXY VMS - Cash closing schema (Cierre de caja)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Gastos (para poder reportar ingresos y gastos diarios)
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  payment_method TEXT DEFAULT 'Efectivo', -- opcional: cómo se pagó el gasto
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Cierres diarios
CREATE TABLE IF NOT EXISTS public.cash_closings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  closing_date DATE NOT NULL UNIQUE,
  opening_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_sales DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_tax DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_expenses DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  payments_by_method JSONB NOT NULL DEFAULT '{}'::jsonb, -- {"Efectivo":123,"Tarjeta":45,...}
  expected_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  counted_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  difference DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS (modo desarrollo: permitir todo)
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_closings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.expenses;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.cash_closings;

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.expenses
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.cash_closings
  FOR ALL USING (true) WITH CHECK (true);

