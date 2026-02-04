-- =========================================================
-- FOXY VMS - Cash closing migration (Migración de Cierre de caja)
-- Ejecuta este script en Supabase SQL Editor para actualizar tablas existentes
-- =========================================================

-- 1. Agregar columna expense_type a expenses si no existe
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'expenses' 
        AND column_name = 'expense_type'
    ) THEN
        ALTER TABLE public.expenses ADD COLUMN expense_type TEXT DEFAULT 'Gasto';
    END IF;
END $$;

-- 2. Crear tabla cash_movements si no existe
CREATE TABLE IF NOT EXISTS public.cash_movements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  movement_type TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  description TEXT,
  staff_id UUID REFERENCES public.staff(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Crear tabla cash_count_denominations si no existe
CREATE TABLE IF NOT EXISTS public.cash_count_denominations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cash_closing_id UUID REFERENCES public.cash_closings(id) ON DELETE CASCADE,
  denomination DECIMAL(10,2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Agregar nuevas columnas a cash_closings
DO $$ 
BEGIN
    -- Información del turno/usuario
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'staff_id') THEN
        ALTER TABLE public.cash_closings ADD COLUMN staff_id UUID REFERENCES public.staff(id);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'staff_name') THEN
        ALTER TABLE public.cash_closings ADD COLUMN staff_name TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'opening_time') THEN
        ALTER TABLE public.cash_closings ADD COLUMN opening_time TIMESTAMP WITH TIME ZONE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'closing_time') THEN
        ALTER TABLE public.cash_closings ADD COLUMN closing_time TIMESTAMP WITH TIME ZONE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'turn_id') THEN
        ALTER TABLE public.cash_closings ADD COLUMN turn_id TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'point_of_sale') THEN
        ALTER TABLE public.cash_closings ADD COLUMN point_of_sale TEXT DEFAULT 'Principal';
    END IF;
    
    -- Conteo físico
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'counted_vouchers') THEN
        ALTER TABLE public.cash_closings ADD COLUMN counted_vouchers DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'count_observations') THEN
        ALTER TABLE public.cash_closings ADD COLUMN count_observations TEXT;
    END IF;
    
    -- Ingresos detallados
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_cash_sales') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_cash_sales DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_card_sales') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_card_sales DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_transfer_sales') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_transfer_sales DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_qr_sales') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_qr_sales DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_other_sales') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_other_sales DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'customer_payments') THEN
        ALTER TABLE public.cash_closings ADD COLUMN customer_payments DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    -- Egresos detallados
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_withdrawals') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_withdrawals DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_petty_cash') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_petty_cash DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_refunds') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_refunds DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_adjustments') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_adjustments DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    -- Movimientos internos
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_internal_movements') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_internal_movements DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    -- Justificación y firma
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'difference_justification') THEN
        ALTER TABLE public.cash_closings ADD COLUMN difference_justification TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'responsible_signature') THEN
        ALTER TABLE public.cash_closings ADD COLUMN responsible_signature TEXT;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'responsible_name') THEN
        ALTER TABLE public.cash_closings ADD COLUMN responsible_name TEXT;
    END IF;
    
    -- Totales finales
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_income') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_income DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'total_outflow') THEN
        ALTER TABLE public.cash_closings ADD COLUMN total_outflow DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'final_cash_amount') THEN
        ALTER TABLE public.cash_closings ADD COLUMN final_cash_amount DECIMAL(10,2) DEFAULT 0.00;
    END IF;
    
    -- updated_at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cash_closings' AND column_name = 'updated_at') THEN
        ALTER TABLE public.cash_closings ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- Crear trigger para updated_at si no existe
CREATE OR REPLACE FUNCTION update_cash_closings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS cash_closings_updated_at ON public.cash_closings;
CREATE TRIGGER cash_closings_updated_at
    BEFORE UPDATE ON public.cash_closings
    FOR EACH ROW
    EXECUTE FUNCTION update_cash_closings_updated_at();

-- Crear índices si no existen
CREATE INDEX IF NOT EXISTS idx_cash_closings_date ON public.cash_closings(closing_date);
CREATE INDEX IF NOT EXISTS idx_cash_closings_staff ON public.cash_closings(staff_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_cash_movements_date ON public.cash_movements(movement_date);
CREATE INDEX IF NOT EXISTS idx_cash_count_denominations_closing ON public.cash_count_denominations(cash_closing_id);

-- Habilitar RLS en nuevas tablas
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_count_denominations ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para nuevas tablas
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.cash_movements;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.cash_count_denominations;

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.cash_movements
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.cash_count_denominations
  FOR ALL USING (true) WITH CHECK (true);
