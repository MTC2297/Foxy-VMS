-- =========================================================
-- FOXY VMS - Cash closing enhanced schema (Cierre de caja mejorado)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Gastos (para poder reportar ingresos y gastos diarios)
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  payment_method TEXT DEFAULT 'Efectivo',
  expense_type TEXT DEFAULT 'Gasto', -- 'Gasto', 'Retiro', 'Devolución', 'Ajuste'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Movimientos internos (aportes, reemplazos de turno)
CREATE TABLE IF NOT EXISTS public.cash_movements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  movement_type TEXT NOT NULL, -- 'Aporte Inicial', 'Reemplazo Turno', 'Ajuste Manual'
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  description TEXT,
  staff_id UUID REFERENCES public.staff(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Conteo físico de caja (denominaciones)
CREATE TABLE IF NOT EXISTS public.cash_count_denominations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cash_closing_id UUID REFERENCES public.cash_closings(id) ON DELETE CASCADE,
  denomination DECIMAL(10,2) NOT NULL, -- Valor de la denominación (ej: 1000, 500, 100, etc.)
  quantity INTEGER NOT NULL DEFAULT 0,
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Cierres diarios (esquema mejorado)
CREATE TABLE IF NOT EXISTS public.cash_closings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  closing_date DATE NOT NULL UNIQUE,
  
  -- Información del turno/usuario
  staff_id UUID REFERENCES public.staff(id),
  staff_name TEXT, -- Nombre del cajero (snapshot al momento del cierre)
  opening_time TIMESTAMP WITH TIME ZONE,
  closing_time TIMESTAMP WITH TIME ZONE,
  turn_id TEXT, -- ID o número del turno
  point_of_sale TEXT DEFAULT 'Principal', -- Punto de venta / sucursal
  
  -- Apertura y cierre
  opening_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  counted_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  counted_vouchers DECIMAL(10,2) DEFAULT 0.00, -- Vales o cupones
  count_observations TEXT, -- Observaciones del conteo físico
  
  -- Resumen de ingresos
  total_sales DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_tax DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_cash_sales DECIMAL(10,2) DEFAULT 0.00,
  total_card_sales DECIMAL(10,2) DEFAULT 0.00,
  total_transfer_sales DECIMAL(10,2) DEFAULT 0.00,
  total_qr_sales DECIMAL(10,2) DEFAULT 0.00,
  total_other_sales DECIMAL(10,2) DEFAULT 0.00,
  customer_payments DECIMAL(10,2) DEFAULT 0.00, -- Pagos de cuentas por cobrar
  
  -- Resumen de egresos
  total_expenses DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_withdrawals DECIMAL(10,2) DEFAULT 0.00, -- Retiros de caja
  total_petty_cash DECIMAL(10,2) DEFAULT 0.00, -- Gastos menores
  total_refunds DECIMAL(10,2) DEFAULT 0.00, -- Devoluciones/reembolsos
  total_adjustments DECIMAL(10,2) DEFAULT 0.00, -- Ajustes manuales
  
  -- Movimientos internos
  total_internal_movements DECIMAL(10,2) DEFAULT 0.00,
  
  -- Métodos de pago (JSONB para flexibilidad)
  payments_by_method JSONB NOT NULL DEFAULT '{}'::jsonb,
  
  -- Cálculos
  expected_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  difference DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  difference_justification TEXT, -- Justificación de diferencias
  
  -- Totales finales
  total_income DECIMAL(10,2) DEFAULT 0.00, -- Ingresos netos
  total_outflow DECIMAL(10,2) DEFAULT 0.00, -- Total egresos
  final_cash_amount DECIMAL(10,2) DEFAULT 0.00, -- Total en caja final
  
  -- Firma digital
  responsible_signature TEXT, -- Firma digital del responsable
  responsible_name TEXT, -- Nombre del responsable que firma
  
  -- Notas generales
  notes TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para mejor rendimiento
CREATE INDEX IF NOT EXISTS idx_cash_closings_date ON public.cash_closings(closing_date);
CREATE INDEX IF NOT EXISTS idx_cash_closings_staff ON public.cash_closings(staff_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_cash_movements_date ON public.cash_movements(movement_date);
CREATE INDEX IF NOT EXISTS idx_cash_count_denominations_closing ON public.cash_count_denominations(cash_closing_id);

-- RLS (modo desarrollo: permitir todo)
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_count_denominations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.expenses;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.cash_closings;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.cash_movements;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.cash_count_denominations;

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.expenses
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.cash_closings
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.cash_movements
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.cash_count_denominations
  FOR ALL USING (true) WITH CHECK (true);

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_cash_closings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER cash_closings_updated_at
    BEFORE UPDATE ON public.cash_closings
    FOR EACH ROW
    EXECUTE FUNCTION update_cash_closings_updated_at();
