-- =========================================================
-- FOXY VMS - Configuración SMTP por Veterinaria
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================
-- Esta tabla almacena las configuraciones SMTP de cada veterinaria
-- para que puedan enviar correos a sus clientes

-- Tabla de configuraciones SMTP
CREATE TABLE IF NOT EXISTS public.smtp_configs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  -- Configuración SMTP
  host TEXT NOT NULL, -- Ej: smtp.gmail.com, smtp.outlook.com
  port INTEGER NOT NULL DEFAULT 587, -- Puerto SMTP (587 para TLS, 465 para SSL)
  secure BOOLEAN DEFAULT false, -- true para SSL (puerto 465), false para TLS (puerto 587)
  
  -- Credenciales de autenticación ("user" entre comillas: palabra reservada en PostgreSQL)
  "user" TEXT NOT NULL, -- Email del remitente
  password TEXT NOT NULL, -- Contraseña o App Password
  
  -- Configuración del remitente
  from_name TEXT, -- Nombre que aparecerá como remitente (ej: "Clínica Veterinaria XYZ")
  from_email TEXT NOT NULL, -- Email del remitente (debe coincidir con 'user')
  
  -- Estado y validación
  is_active BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false, -- Indica si la configuración ha sido verificada
  last_test_at TIMESTAMP WITH TIME ZONE, -- Última vez que se probó la configuración
  last_test_result TEXT, -- Resultado de la última prueba ('success', 'error')
  last_test_error TEXT, -- Mensaje de error si la última prueba falló
  
  -- Metadatos
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Una sola configuración activa por tenant
  CONSTRAINT smtp_configs_tenant_unique UNIQUE (tenant_id)
);

-- Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_smtp_configs_tenant 
  ON public.smtp_configs(tenant_id) 
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_smtp_configs_active 
  ON public.smtp_configs(is_active) 
  WHERE is_active = true;

-- Habilitar Row Level Security
ALTER TABLE public.smtp_configs ENABLE ROW LEVEL SECURITY;

-- Política: Solo el tenant puede ver/editar su propia configuración SMTP
DROP POLICY IF EXISTS "Permitir acceso a propia config SMTP" ON public.smtp_configs;
CREATE POLICY "Permitir acceso a propia config SMTP" 
ON public.smtp_configs
FOR ALL 
USING (true) -- Por ahora permitimos todo para desarrollo
WITH CHECK (true);

-- Trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_smtp_configs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_smtp_configs_updated_at ON public.smtp_configs;
CREATE TRIGGER trigger_update_smtp_configs_updated_at
  BEFORE UPDATE ON public.smtp_configs
  FOR EACH ROW
  EXECUTE FUNCTION update_smtp_configs_updated_at();

-- Comentarios para documentación
COMMENT ON TABLE public.smtp_configs IS 'Configuraciones SMTP por veterinaria para envío de correos';
COMMENT ON COLUMN public.smtp_configs.tenant_id IS 'ID de la veterinaria (tenant)';
COMMENT ON COLUMN public.smtp_configs.host IS 'Servidor SMTP (ej: smtp.gmail.com)';
COMMENT ON COLUMN public.smtp_configs.port IS 'Puerto SMTP (587 para TLS, 465 para SSL)';
COMMENT ON COLUMN public.smtp_configs.secure IS 'true para SSL (puerto 465), false para TLS (puerto 587)';
COMMENT ON COLUMN public.smtp_configs."user" IS 'Email del remitente para autenticación SMTP';
COMMENT ON COLUMN public.smtp_configs.password IS 'Contraseña o App Password del email (almacenar cifrada; el backend Node cifra al guardar y descifra al enviar)';
COMMENT ON COLUMN public.smtp_configs.from_name IS 'Nombre que aparecerá como remitente en los correos';
COMMENT ON COLUMN public.smtp_configs.from_email IS 'Email del remitente (debe coincidir con user)';
COMMENT ON COLUMN public.smtp_configs.is_verified IS 'Indica si la configuración ha sido verificada con éxito';
COMMENT ON COLUMN public.smtp_configs.last_test_at IS 'Última vez que se probó la configuración';
COMMENT ON COLUMN public.smtp_configs.last_test_result IS 'Resultado de la última prueba (success/error)';

-- =========================================================
-- Tabla de registro de correos enviados (opcional, para auditoría)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  -- Información del correo
  to_email TEXT NOT NULL,
  to_name TEXT,
  subject TEXT NOT NULL,
  email_type TEXT, -- 'appointment_reminder', 'vaccination_reminder', 'custom', etc.
  
  -- Estado del envío
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'sent', 'failed'
  sent_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  
  -- Relaciones opcionales
  owner_id UUID REFERENCES public.owners(id) ON DELETE SET NULL,
  patient_id UUID REFERENCES public.patients(id) ON DELETE SET NULL,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  
  -- Metadatos
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para búsquedas
CREATE INDEX IF NOT EXISTS idx_email_logs_tenant 
  ON public.email_logs(tenant_id);

CREATE INDEX IF NOT EXISTS idx_email_logs_owner 
  ON public.email_logs(owner_id) 
  WHERE owner_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_logs_status 
  ON public.email_logs(status);

CREATE INDEX IF NOT EXISTS idx_email_logs_created 
  ON public.email_logs(created_at DESC);

-- Habilitar RLS
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

-- Política para email_logs
DROP POLICY IF EXISTS "Permitir acceso a propios logs de email" ON public.email_logs;
CREATE POLICY "Permitir acceso a propios logs de email" 
ON public.email_logs
FOR ALL 
USING (true) -- Por ahora permitimos todo para desarrollo
WITH CHECK (true);

-- Comentarios
COMMENT ON TABLE public.email_logs IS 'Registro de correos enviados para auditoría';
COMMENT ON COLUMN public.email_logs.email_type IS 'Tipo de correo: appointment_reminder, vaccination_reminder, custom, etc.';
COMMENT ON COLUMN public.email_logs.status IS 'Estado: pending, sent, failed';
