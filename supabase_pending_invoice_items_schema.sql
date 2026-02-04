-- =========================================================
-- Tabla de Items Pendientes de Facturación
-- =========================================================
-- Esta tabla almacena servicios registrados que tienen precio
-- y están pendientes de ser facturados (vacunas, desparasitación,
-- exámenes complementarios, procedimientos quirúrgicos)

CREATE TABLE IF NOT EXISTS public.pending_invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
    
    -- Tipo de item pendiente
    item_category TEXT NOT NULL, -- 'medication', 'service', 'laboratory_test', 'surgical_procedure'
    
    -- Referencia al registro original
    source_table TEXT NOT NULL, -- 'vaccinations', 'deworming', 'laboratory_tests', 'surgical_procedures', 'inventory', 'services'
    source_id UUID NOT NULL, -- ID del registro en la tabla origen
    
    -- Información del item
    item_name TEXT NOT NULL, -- Nombre del servicio/producto
    item_description TEXT, -- Descripción adicional
    quantity INTEGER DEFAULT 1, -- Cantidad
    unit_price DECIMAL(10, 2) NOT NULL, -- Precio unitario
    total_price DECIMAL(10, 2) NOT NULL, -- Precio total (quantity * unit_price)
    
    -- Información adicional según el tipo
    metadata JSONB, -- Información adicional (lote, fecha, etc.)
    
    -- Estado
    status TEXT DEFAULT 'pending', -- 'pending', 'invoiced', 'cancelled'
    invoiced_at TIMESTAMP WITH TIME ZONE, -- Fecha en que se facturó
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL, -- ID de la factura si ya se facturó
    
    -- Metadatos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_pending_invoice_items_patient ON public.pending_invoice_items(patient_id);
CREATE INDEX IF NOT EXISTS idx_pending_invoice_items_category ON public.pending_invoice_items(item_category);
CREATE INDEX IF NOT EXISTS idx_pending_invoice_items_status ON public.pending_invoice_items(status);
CREATE INDEX IF NOT EXISTS idx_pending_invoice_items_source ON public.pending_invoice_items(source_table, source_id);
CREATE INDEX IF NOT EXISTS idx_pending_invoice_items_created ON public.pending_invoice_items(created_at DESC);

-- Comentarios
COMMENT ON TABLE public.pending_invoice_items IS 'Items pendientes de facturación (servicios registrados con precio)';
COMMENT ON COLUMN public.pending_invoice_items.item_category IS 'Categoría: medication, service, laboratory_test, surgical_procedure';
COMMENT ON COLUMN public.pending_invoice_items.source_table IS 'Tabla origen del registro (vaccinations, deworming, laboratory_tests, etc.)';
COMMENT ON COLUMN public.pending_invoice_items.source_id IS 'ID del registro en la tabla origen';
COMMENT ON COLUMN public.pending_invoice_items.metadata IS 'Información adicional en formato JSONB (lote, fecha, tipo, etc.)';

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_pending_invoice_items_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_pending_invoice_items_updated_at ON public.pending_invoice_items;
CREATE TRIGGER trigger_update_pending_invoice_items_updated_at
    BEFORE UPDATE ON public.pending_invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION update_pending_invoice_items_updated_at();

-- RLS
ALTER TABLE public.pending_invoice_items ENABLE ROW LEVEL SECURITY;

-- Políticas RLS: Permitir acceso público para desarrollo (cambiar cuando se implemente autenticación)
DROP POLICY IF EXISTS "Allow public read access" ON public.pending_invoice_items;
DROP POLICY IF EXISTS "Allow public write access" ON public.pending_invoice_items;
DROP POLICY IF EXISTS "Allow public update access" ON public.pending_invoice_items;
DROP POLICY IF EXISTS "Allow public delete access" ON public.pending_invoice_items;
DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON public.pending_invoice_items;

CREATE POLICY "Allow public read access" ON public.pending_invoice_items
    FOR SELECT
    USING (true);

CREATE POLICY "Allow public write access" ON public.pending_invoice_items
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Allow public update access" ON public.pending_invoice_items
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Allow public delete access" ON public.pending_invoice_items
    FOR DELETE
    USING (true);
