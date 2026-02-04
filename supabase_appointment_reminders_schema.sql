-- =========================================================
-- FOXY VMS - Appointment reminders schema
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

CREATE TABLE IF NOT EXISTS public.appointment_reminders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  appointment_id UUID NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'WhatsApp' CHECK (channel IN ('WhatsApp', 'Email', 'SMS', 'Push')),
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pendiente' CHECK (status IN ('Pendiente', 'Enviado', 'Fallido', 'Cancelado')),
  payload JSONB, -- datos para envío (tel/email/mensaje). No guardar secretos.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.appointment_reminders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.appointment_reminders;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.appointment_reminders
  FOR ALL USING (true) WITH CHECK (true);

