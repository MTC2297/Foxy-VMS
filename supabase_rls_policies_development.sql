-- =========================================================
-- FOXY VMS - RLS Policies para Desarrollo
-- Este script crea políticas RLS permisivas para desarrollo
-- Ejecuta este script DESPUÉS de supabase_multi_tenant_schema.sql
-- =========================================================

-- IMPORTANTE: Estas políticas son PERMISIVAS para desarrollo
-- En producción, deben ser más restrictivas basadas en roles de usuario

-- =========================================================
-- POLÍTICAS RLS PARA TABLAS PRINCIPALES
-- =========================================================

-- Patients (Pacientes)
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on patients" ON public.patients;
CREATE POLICY "Allow all operations on patients" ON public.patients
  FOR ALL USING (true) WITH CHECK (true);

-- Owners (Dueños)
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on owners" ON public.owners;
CREATE POLICY "Allow all operations on owners" ON public.owners
  FOR ALL USING (true) WITH CHECK (true);

-- Appointments (Citas)
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on appointments" ON public.appointments;
CREATE POLICY "Allow all operations on appointments" ON public.appointments
  FOR ALL USING (true) WITH CHECK (true);

-- Staff (Personal)
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on staff" ON public.staff;
CREATE POLICY "Allow all operations on staff" ON public.staff
  FOR ALL USING (true) WITH CHECK (true);

-- Inventory (Inventario)
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on inventory" ON public.inventory;
CREATE POLICY "Allow all operations on inventory" ON public.inventory
  FOR ALL USING (true) WITH CHECK (true);

-- Services (Servicios)
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on services" ON public.services;
CREATE POLICY "Allow all operations on services" ON public.services
  FOR ALL USING (true) WITH CHECK (true);

-- Cash Closings (Cierres de Caja)
ALTER TABLE public.cash_closings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on cash_closings" ON public.cash_closings;
CREATE POLICY "Allow all operations on cash_closings" ON public.cash_closings
  FOR ALL USING (true) WITH CHECK (true);

-- Expenses (Gastos)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'expenses') THEN
    ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on expenses" ON public.expenses;
    EXECUTE 'CREATE POLICY "Allow all operations on expenses" ON public.expenses FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Clinical Notes (Notas Clínicas)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clinical_notes') THEN
    ALTER TABLE public.clinical_notes ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on clinical_notes" ON public.clinical_notes;
    EXECUTE 'CREATE POLICY "Allow all operations on clinical_notes" ON public.clinical_notes FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Vaccinations (Vacunaciones)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vaccinations') THEN
    ALTER TABLE public.vaccinations ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on vaccinations" ON public.vaccinations;
    EXECUTE 'CREATE POLICY "Allow all operations on vaccinations" ON public.vaccinations FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Deworming (Desparasitaciones)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'deworming') THEN
    ALTER TABLE public.deworming ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on deworming" ON public.deworming;
    EXECUTE 'CREATE POLICY "Allow all operations on deworming" ON public.deworming FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Patient Medical History
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'patient_medical_history') THEN
    ALTER TABLE public.patient_medical_history ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on patient_medical_history" ON public.patient_medical_history;
    EXECUTE 'CREATE POLICY "Allow all operations on patient_medical_history" ON public.patient_medical_history FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Laboratory Tests
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'laboratory_tests') THEN
    ALTER TABLE public.laboratory_tests ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on laboratory_tests" ON public.laboratory_tests;
    EXECUTE 'CREATE POLICY "Allow all operations on laboratory_tests" ON public.laboratory_tests FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Surgical Procedures
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'surgical_procedures') THEN
    ALTER TABLE public.surgical_procedures ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on surgical_procedures" ON public.surgical_procedures;
    EXECUTE 'CREATE POLICY "Allow all operations on surgical_procedures" ON public.surgical_procedures FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Informed Consents
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'informed_consents') THEN
    ALTER TABLE public.informed_consents ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on informed_consents" ON public.informed_consents;
    EXECUTE 'CREATE POLICY "Allow all operations on informed_consents" ON public.informed_consents FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Prescriptions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'prescriptions') THEN
    ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on prescriptions" ON public.prescriptions;
    EXECUTE 'CREATE POLICY "Allow all operations on prescriptions" ON public.prescriptions FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Sales (Ventas/Facturación)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sales') THEN
    ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on sales" ON public.sales;
    EXECUTE 'CREATE POLICY "Allow all operations on sales" ON public.sales FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Invoices (Facturas)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'invoices') THEN
    ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on invoices" ON public.invoices;
    EXECUTE 'CREATE POLICY "Allow all operations on invoices" ON public.invoices FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Invoice Items
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'invoice_items') THEN
    ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on invoice_items" ON public.invoice_items;
    EXECUTE 'CREATE POLICY "Allow all operations on invoice_items" ON public.invoice_items FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Pending Invoice Items
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'pending_invoice_items') THEN
    ALTER TABLE public.pending_invoice_items ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on pending_invoice_items" ON public.pending_invoice_items;
    EXECUTE 'CREATE POLICY "Allow all operations on pending_invoice_items" ON public.pending_invoice_items FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Vaccines Catalog
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'vaccines_catalog') THEN
    ALTER TABLE public.vaccines_catalog ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on vaccines_catalog" ON public.vaccines_catalog;
    EXECUTE 'CREATE POLICY "Allow all operations on vaccines_catalog" ON public.vaccines_catalog FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Medications Catalog
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'medications_catalog') THEN
    ALTER TABLE public.medications_catalog ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on medications_catalog" ON public.medications_catalog;
    EXECUTE 'CREATE POLICY "Allow all operations on medications_catalog" ON public.medications_catalog FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Appointment Reminders
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'appointment_reminders') THEN
    ALTER TABLE public.appointment_reminders ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on appointment_reminders" ON public.appointment_reminders;
    EXECUTE 'CREATE POLICY "Allow all operations on appointment_reminders" ON public.appointment_reminders FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Media Attachments
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'media_attachments') THEN
    ALTER TABLE public.media_attachments ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on media_attachments" ON public.media_attachments;
    EXECUTE 'CREATE POLICY "Allow all operations on media_attachments" ON public.media_attachments FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Tenants (Veterinarias) - Política permisiva para desarrollo
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
    ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on tenants" ON public.tenants;
    EXECUTE 'CREATE POLICY "Allow all operations on tenants" ON public.tenants FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- Tenant Notifications (Notificaciones a Veterinarias)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenant_notifications') THEN
    ALTER TABLE public.tenant_notifications ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all operations on tenant_notifications" ON public.tenant_notifications;
    EXECUTE 'CREATE POLICY "Allow all operations on tenant_notifications" ON public.tenant_notifications FOR ALL USING (true) WITH CHECK (true)';
  END IF;
END $$;

-- =========================================================
-- COMENTARIOS FINALES
-- =========================================================
COMMENT ON POLICY "Allow all operations on patients" ON public.patients IS 'Política permisiva para desarrollo. En producción, debe filtrar por tenant_id.';
COMMENT ON POLICY "Allow all operations on owners" ON public.owners IS 'Política permisiva para desarrollo. En producción, debe filtrar por tenant_id.';
COMMENT ON POLICY "Allow all operations on appointments" ON public.appointments IS 'Política permisiva para desarrollo. En producción, debe filtrar por tenant_id.';
