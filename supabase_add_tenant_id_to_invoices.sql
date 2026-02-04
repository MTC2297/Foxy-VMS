-- =========================================================
-- AGREGAR tenant_id A TABLAS DE FACTURACIÓN
-- Este script agrega tenant_id a las tablas de facturación
-- que faltan en el schema multi-tenant
-- =========================================================

-- Invoices (Facturas)
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_id ON public.invoices(tenant_id);

-- Invoice Items (Items de Factura)
ALTER TABLE public.invoice_items
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_invoice_items_tenant_id ON public.invoice_items(tenant_id);

-- Actualizar constraint de unicidad en invoices si existe
-- (algunas tablas pueden tener constraints que necesiten incluir tenant_id)
DO $$
BEGIN
  -- Si existe un constraint único en invoices que no incluye tenant_id, podría necesitar actualización
  -- Por ahora solo agregamos la columna, los constraints se pueden actualizar después si es necesario
  NULL;
END $$;
