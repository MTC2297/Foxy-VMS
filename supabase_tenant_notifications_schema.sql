-- =========================================================
-- TABLA PARA NOTIFICACIONES Y PROMOCIONES A VETERINARIAS
-- Este script crea la tabla para almacenar notificaciones
-- enviadas desde MotherVet a las veterinarias clientes
-- =========================================================

CREATE TABLE IF NOT EXISTS public.tenant_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('billing', 'promotion')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  promotion_discount DECIMAL(5,2),
  promotion_services TEXT[],
  send_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  recipient_email TEXT NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID -- ID del usuario que creó la notificación (opcional)
);

CREATE INDEX IF NOT EXISTS idx_tenant_notifications_tenant_id ON public.tenant_notifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_notifications_status ON public.tenant_notifications(status);
CREATE INDEX IF NOT EXISTS idx_tenant_notifications_send_date ON public.tenant_notifications(send_date);

-- RLS (modo desarrollo: permitir todo)
ALTER TABLE public.tenant_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.tenant_notifications;

CREATE POLICY "Permitir todo a usuarios anonimos" ON public.tenant_notifications
  FOR ALL USING (true) WITH CHECK (true);

COMMENT ON TABLE public.tenant_notifications IS 'Notificaciones y promociones enviadas desde MotherVet a las veterinarias clientes';
COMMENT ON COLUMN public.tenant_notifications.type IS 'Tipo de notificación: billing (cobro) o promotion (promoción)';
COMMENT ON COLUMN public.tenant_notifications.status IS 'Estado: pending (pendiente), sent (enviada), failed (fallida)';
