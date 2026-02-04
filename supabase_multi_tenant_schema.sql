-- =========================================================
-- FOXY VMS - Multi-Tenant Schema (Sistema Multi-Veterinaria)
-- Este script convierte la aplicación en multi-tenant
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- =========================================================
-- 1. TABLA DE TENANTS (VETERINARIAS)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  business_name TEXT, -- Razón social
  tax_id TEXT, -- Número de identificación fiscal (opcional)
  email TEXT,
  phone TEXT,
  address TEXT,
  province TEXT CHECK (province IN ('1', '2', '3', '4', '5', '6', '7')),
  logo_url TEXT, -- URL del logo de la veterinaria
  settings JSONB DEFAULT '{}'::jsonb, -- Configuraciones específicas de la veterinaria
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índice para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_tenants_name ON public.tenants(name);
CREATE INDEX IF NOT EXISTS idx_tenants_active ON public.tenants(is_active) WHERE is_active = true;

-- Comentarios
COMMENT ON TABLE public.tenants IS 'Tabla de tenants (veterinarias). Cada veterinaria es un tenant independiente.';
COMMENT ON COLUMN public.tenants.settings IS 'Configuraciones específicas de la veterinaria en formato JSON';

-- =========================================================
-- 2. AGREGAR tenant_id A TODAS LAS TABLAS PRINCIPALES
-- =========================================================

-- Patients (Pacientes)
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_patients_tenant_id ON public.patients(tenant_id);

-- Owners (Dueños)
ALTER TABLE public.owners
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_owners_tenant_id ON public.owners(tenant_id);

-- Appointments (Citas)
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_appointments_tenant_id ON public.appointments(tenant_id);

-- Staff (Personal)
ALTER TABLE public.staff
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_staff_tenant_id ON public.staff(tenant_id);

-- Inventory (Inventario)
ALTER TABLE public.inventory
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_inventory_tenant_id ON public.inventory(tenant_id);

-- Services (Servicios)
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_services_tenant_id ON public.services(tenant_id);

-- Cash Closings (Cierres de Caja)
ALTER TABLE public.cash_closings
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_cash_closings_tenant_id ON public.cash_closings(tenant_id);

-- Expenses (Gastos)
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_expenses_tenant_id ON public.expenses(tenant_id);

-- Clinical Notes (Notas Clínicas)
ALTER TABLE public.clinical_notes
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_clinical_notes_tenant_id ON public.clinical_notes(tenant_id);

-- Vaccinations (Vacunaciones)
ALTER TABLE public.vaccinations
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_vaccinations_tenant_id ON public.vaccinations(tenant_id);

-- Deworming (Desparasitaciones)
ALTER TABLE public.deworming
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_deworming_tenant_id ON public.deworming(tenant_id);

-- Patient Medical History (Historial Médico)
ALTER TABLE public.patient_medical_history
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_patient_medical_history_tenant_id ON public.patient_medical_history(tenant_id);

-- Laboratory Tests (Exámenes de Laboratorio)
ALTER TABLE public.laboratory_tests
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_laboratory_tests_tenant_id ON public.laboratory_tests(tenant_id);

-- Surgical Procedures (Procedimientos Quirúrgicos)
ALTER TABLE public.surgical_procedures
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_surgical_procedures_tenant_id ON public.surgical_procedures(tenant_id);

-- Informed Consents (Consentimientos Informados)
ALTER TABLE public.informed_consents
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_informed_consents_tenant_id ON public.informed_consents(tenant_id);

-- Prescriptions (Prescripciones)
ALTER TABLE public.prescriptions
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_prescriptions_tenant_id ON public.prescriptions(tenant_id);

-- Sales (Ventas/Facturación)
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_sales_tenant_id ON public.sales(tenant_id);

-- Invoices (Facturas)
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_id ON public.invoices(tenant_id);

-- Invoice Items (Items de Factura)
ALTER TABLE public.invoice_items
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_invoice_items_tenant_id ON public.invoice_items(tenant_id);

-- Pending Invoice Items (Items de Factura Pendientes)
ALTER TABLE public.pending_invoice_items
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_pending_invoice_items_tenant_id ON public.pending_invoice_items(tenant_id);

-- Vaccines Catalog (Catálogo de Vacunas) - Compartido pero con tenant_id para personalización
ALTER TABLE public.vaccines_catalog
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_vaccines_catalog_tenant_id ON public.vaccines_catalog(tenant_id);

-- Medications Catalog (Catálogo de Medicamentos) - Compartido pero con tenant_id para personalización
ALTER TABLE public.medications_catalog
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_medications_catalog_tenant_id ON public.medications_catalog(tenant_id);

-- Appointment Reminders (Recordatorios de Citas)
ALTER TABLE public.appointment_reminders
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_appointment_reminders_tenant_id ON public.appointment_reminders(tenant_id);

-- Media Attachments (Archivos Adjuntos)
ALTER TABLE public.media_attachments
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_media_attachments_tenant_id ON public.media_attachments(tenant_id);

-- =========================================================
-- 3. ACTUALIZAR CONSTRAINT DE UNICIDAD EN OWNERS
-- =========================================================
-- Remover constraint de nombre único global y hacerlo único por tenant
DO $$
BEGIN
  -- Eliminar constraint antiguo si existe
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'owners_name_unique'
  ) THEN
    ALTER TABLE public.owners
      DROP CONSTRAINT owners_name_unique;
  END IF;
  
  -- Crear constraint único por tenant
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'owners_name_tenant_unique'
  ) THEN
    ALTER TABLE public.owners
      ADD CONSTRAINT owners_name_tenant_unique UNIQUE (name, tenant_id);
  END IF;
END $$;

-- =========================================================
-- 4. ACTUALIZAR CONSTRAINT DE UNICIDAD EN STAFF (email)
-- =========================================================
-- Hacer email único por tenant en lugar de global
DO $$
BEGIN
  -- Eliminar constraint antiguo si existe
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'staff_email_key'
  ) THEN
    ALTER TABLE public.staff
      DROP CONSTRAINT staff_email_key;
  END IF;
  
  -- Crear constraint único por tenant
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'staff_email_tenant_unique'
  ) THEN
    ALTER TABLE public.staff
      ADD CONSTRAINT staff_email_tenant_unique UNIQUE (email, tenant_id);
  END IF;
END $$;

-- =========================================================
-- 5. ACTUALIZAR CONSTRAINT DE UNICIDAD EN CASH_CLOSINGS (closing_date)
-- =========================================================
-- Hacer closing_date único por tenant
DO $$
BEGIN
  -- Eliminar constraint antiguo si existe
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cash_closings_closing_date_key'
  ) THEN
    ALTER TABLE public.cash_closings
      DROP CONSTRAINT cash_closings_closing_date_key;
  END IF;
  
  -- Crear constraint único por tenant
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cash_closings_date_tenant_unique'
  ) THEN
    ALTER TABLE public.cash_closings
      ADD CONSTRAINT cash_closings_date_tenant_unique UNIQUE (closing_date, tenant_id);
  END IF;
END $$;

-- =========================================================
-- 6. ACTUALIZAR TRIGGER DE NÚMERO DE EXPEDIENTE
-- =========================================================
-- El trigger de número de expediente ya usa owner_id, que ahora tiene tenant_id
-- No necesita cambios adicionales, pero debemos asegurarnos de que el número
-- de expediente sea único por tenant (no global)

-- Actualizar índice único de medical_record_number para incluir tenant_id
DROP INDEX IF EXISTS idx_patients_medical_record_number;
DROP INDEX IF EXISTS idx_patients_medical_record_number_tenant;

-- Crear índice único compuesto (medical_record_number + tenant_id)
CREATE UNIQUE INDEX idx_patients_medical_record_number_tenant 
  ON public.patients(medical_record_number, tenant_id) 
  WHERE medical_record_number IS NOT NULL;

-- =========================================================
-- 7. ROW LEVEL SECURITY (RLS) - POLÍTICAS MULTI-TENANT
-- =========================================================

-- Habilitar RLS en tenants
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- Política para tenants: todos pueden leer tenants activos
DROP POLICY IF EXISTS "Allow read active tenants" ON public.tenants;
CREATE POLICY "Allow read active tenants" ON public.tenants
  FOR SELECT
  USING (is_active = true);

-- Política para INSERT: permitir crear nuevos tenants
-- En producción, esto debería estar restringido a usuarios con rol específico
DROP POLICY IF EXISTS "Allow insert tenants" ON public.tenants;
CREATE POLICY "Allow insert tenants" ON public.tenants
  FOR INSERT
  WITH CHECK (true);

-- Política para UPDATE: permitir actualizar tenants
-- En producción, esto debería estar restringido a usuarios con rol específico
DROP POLICY IF EXISTS "Allow update tenants" ON public.tenants;
CREATE POLICY "Allow update tenants" ON public.tenants
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Política para DELETE: permitir eliminar tenants (opcional, para desarrollo)
-- En producción, esto debería estar muy restringido
DROP POLICY IF EXISTS "Allow delete tenants" ON public.tenants;
CREATE POLICY "Allow delete tenants" ON public.tenants
  FOR DELETE
  USING (true);

-- Política para todas las tablas: solo ver/editar datos de tu tenant
-- Esto se aplicará mediante el contexto de la aplicación, pero también
-- podemos crear políticas RLS como capa adicional de seguridad

-- Función helper para obtener tenant_id del contexto (se usará desde la app)
-- Por ahora, las políticas permitirán todo, pero la aplicación filtrará por tenant_id

-- =========================================================
-- 8. CREAR TENANT POR DEFECTO (PARA MIGRACIÓN)
-- =========================================================
-- Crear MotherVet (tenant principal de gestión)
INSERT INTO public.tenants (id, name, business_name, is_active, settings)
VALUES (
  '00000000-0000-0000-0000-000000000001'::uuid,
  'MotherVet',
  'MotherVet - Sistema de Gestión',
  true,
  '{"setup_completed": true, "is_mother_vet": true}'::jsonb
)
ON CONFLICT (id) DO UPDATE
SET name = 'MotherVet',
    business_name = 'MotherVet - Sistema de Gestión',
    settings = '{"setup_completed": true, "is_mother_vet": true}'::jsonb;

-- Asignar todos los registros existentes al tenant por defecto
UPDATE public.patients SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.owners SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.appointments SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.staff SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.inventory SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.services SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.cash_closings SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.expenses SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;
UPDATE public.clinical_notes SET tenant_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE tenant_id IS NULL;

-- Para tablas que pueden no existir, usar DO block
DO $$
BEGIN
  -- Vaccinations
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vaccinations') THEN
    EXECUTE 'UPDATE public.vaccinations SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Deworming
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'deworming') THEN
    EXECUTE 'UPDATE public.deworming SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Patient Medical History
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'patient_medical_history') THEN
    EXECUTE 'UPDATE public.patient_medical_history SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Laboratory Tests
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'laboratory_tests') THEN
    EXECUTE 'UPDATE public.laboratory_tests SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Surgical Procedures
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'surgical_procedures') THEN
    EXECUTE 'UPDATE public.surgical_procedures SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Informed Consents
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'informed_consents') THEN
    EXECUTE 'UPDATE public.informed_consents SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Prescriptions
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'prescriptions') THEN
    EXECUTE 'UPDATE public.prescriptions SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Sales
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sales') THEN
    EXECUTE 'UPDATE public.sales SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Invoices
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'invoices') THEN
    EXECUTE 'UPDATE public.invoices SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Invoice Items
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'invoice_items') THEN
    EXECUTE 'UPDATE public.invoice_items SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Pending Invoice Items
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'pending_invoice_items') THEN
    EXECUTE 'UPDATE public.pending_invoice_items SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Vaccines Catalog
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vaccines_catalog') THEN
    EXECUTE 'UPDATE public.vaccines_catalog SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Medications Catalog
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'medications_catalog') THEN
    EXECUTE 'UPDATE public.medications_catalog SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Appointment Reminders
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'appointment_reminders') THEN
    EXECUTE 'UPDATE public.appointment_reminders SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
  
  -- Media Attachments
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'media_attachments') THEN
    EXECUTE 'UPDATE public.media_attachments SET tenant_id = ''00000000-0000-0000-0000-000000000001''::uuid WHERE tenant_id IS NULL';
  END IF;
END $$;

-- =========================================================
-- 9. HACER tenant_id REQUERIDO EN NUEVOS REGISTROS
-- =========================================================
-- Agregar NOT NULL constraint después de migrar datos existentes
-- (Comentado por ahora para no romper datos existentes)
-- ALTER TABLE public.patients ALTER COLUMN tenant_id SET NOT NULL;
-- ALTER TABLE public.owners ALTER COLUMN tenant_id SET NOT NULL;
-- ... (aplicar a todas las tablas)

-- =========================================================
-- 10. COMENTARIOS FINALES
-- =========================================================
COMMENT ON TABLE public.tenants IS 'Sistema multi-tenant: cada veterinaria es un tenant independiente con sus propios datos.';
COMMENT ON COLUMN public.patients.tenant_id IS 'ID del tenant (veterinaria) al que pertenece este paciente. REQUERIDO para multi-tenant.';
COMMENT ON COLUMN public.owners.tenant_id IS 'ID del tenant (veterinaria) al que pertenece este dueño. REQUERIDO para multi-tenant.';
