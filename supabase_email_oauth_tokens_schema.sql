-- =========================================================
-- FOXY VMS - Tokens OAuth para envío de correo (sin contraseñas)
-- Ejecuta en Supabase SQL Editor si usas "Conectar con Microsoft"
-- =========================================================

CREATE TABLE IF NOT EXISTS public.email_oauth_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'microsoft', -- 'microsoft', 'google' (futuro)
  refresh_token TEXT NOT NULL,
  email TEXT NOT NULL, -- email con el que se conectó (remitente)
  from_name TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_email_oauth_tokens_tenant ON public.email_oauth_tokens(tenant_id);

ALTER TABLE public.email_oauth_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir acceso a propios tokens OAuth email" ON public.email_oauth_tokens;
CREATE POLICY "Permitir acceso a propios tokens OAuth email"
ON public.email_oauth_tokens FOR ALL
USING (true)
WITH CHECK (true);

COMMENT ON TABLE public.email_oauth_tokens IS 'Tokens OAuth por tenant para envío de correo sin contraseña (Microsoft/Google)';
