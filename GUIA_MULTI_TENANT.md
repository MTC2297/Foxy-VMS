# 🏢 Guía de Implementación Multi-Tenant

Esta guía explica cómo se ha implementado el sistema multi-tenant en Foxy VMS para que múltiples veterinarias puedan usar la aplicación de forma independiente.

## 📋 Tabla de Contenidos

1. [Arquitectura Multi-Tenant](#arquitectura-multi-tenant)
2. [Cambios en Base de Datos](#cambios-en-base-de-datos)
3. [Cambios en el Código](#cambios-en-el-código)
4. [Actualización de Componentes](#actualización-de-componentes)
5. [Ejemplos de Uso](#ejemplos-de-uso)

---

## 🏗️ Arquitectura Multi-Tenant

### Concepto

Cada **veterinaria** es un **tenant** independiente con:
- Sus propios pacientes y dueños
- Sus propios staff y citas
- Su propio inventario y servicios
- Sus propios registros financieros
- Sus propios expedientes clínicos

### Estructura

```
Tenant (Veterinaria)
├── Patients (Pacientes)
├── Owners (Dueños)
├── Appointments (Citas)
├── Staff (Personal)
├── Inventory (Inventario)
├── Services (Servicios)
├── Cash Closings (Cierres de Caja)
├── Clinical Records (Expedientes)
└── ... (todas las demás tablas)
```

---

## 🗄️ Cambios en Base de Datos

### 1. Ejecutar Script SQL

**IMPORTANTE**: Ejecuta primero el script `supabase_multi_tenant_schema.sql` en Supabase SQL Editor.

Este script:
- ✅ Crea la tabla `tenants`
- ✅ Agrega `tenant_id` a todas las tablas principales
- ✅ Crea índices para optimizar consultas
- ✅ Actualiza constraints de unicidad (email, nombres) para ser únicos por tenant
- ✅ Migra datos existentes a un tenant por defecto
- ✅ Configura RLS (Row Level Security)

### 2. Tabla de Tenants

```sql
CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  business_name TEXT,
  tax_id TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  province TEXT,
  logo_url TEXT,
  settings JSONB,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### 3. Tablas Actualizadas

Todas las tablas principales ahora tienen:
- `tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE`
- Índice en `tenant_id` para consultas rápidas

---

## 💻 Cambios en el Código

### 1. Contexto de Tenant

**Archivo**: `src/contexts/TenantContext.jsx`

Proporciona:
- `currentTenant`: Tenant actual seleccionado
- `tenantId`: ID del tenant actual
- `tenants`: Lista de todos los tenants
- `changeTenant()`: Cambiar de tenant
- `createTenant()`: Crear nuevo tenant
- `updateTenant()`: Actualizar tenant

### 2. Helpers de Supabase

**Archivo**: `src/lib/supabaseClient.js`

Nuevas funciones helper:
- `getTenantQuery(tableName, tenantId)`: Query con filtro automático por tenant
- `insertWithTenant(tableName, data, tenantId)`: Insertar con tenant_id automático
- `updateWithTenant(tableName, id, data, tenantId)`: Actualizar con verificación de tenant
- `deleteWithTenant(tableName, id, tenantId)`: Eliminar con verificación de tenant

### 3. Componente TenantSelector

**Archivo**: `src/components/TenantSelector.jsx`

Selector visual en el header para:
- Ver tenant actual
- Cambiar de tenant
- Crear nuevo tenant

---

## 🔄 Actualización de Componentes

### Patrón General

**ANTES**:
```javascript
const { data } = await supabase
  .from('patients')
  .select('*');
```

**DESPUÉS**:
```javascript
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery, insertWithTenant } from '../lib/supabaseClient';

const { tenantId } = useTenant();

// Para SELECT
const { data } = await getTenantQuery('patients', tenantId);

// Para INSERT
await insertWithTenant('patients', patientData, tenantId);
```

### Ejemplo Completo: Patients.jsx

```javascript
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery, insertWithTenant, updateWithTenant, deleteWithTenant } from '../lib/supabaseClient';

const Patients = () => {
    const { tenantId } = useTenant();
    
    const fetchPatients = async () => {
        const { data, error } = await getTenantQuery('patients', tenantId)
            .order('name', { ascending: true });
        // ...
    };
    
    const handleDelete = async (id) => {
        await deleteWithTenant('patients', id, tenantId);
        // ...
    };
    
    // ...
};
```

---

## 📝 Lista de Componentes a Actualizar

### Componentes Principales

1. ✅ **Patients.jsx** - Gestión de pacientes
2. ✅ **Appointments.jsx** - Agenda de citas
3. ✅ **Staff.jsx** - Personal clínico
4. ✅ **Inventory.jsx** - Inventario
5. ✅ **Services.jsx** - Servicios
6. ✅ **CashClosing.jsx** - Cierre de caja
7. ✅ **Reports.jsx** - Reportes/BI
8. ✅ **Prescriptions.jsx** - Facturación
9. ✅ **AddPatientModal.jsx** - Modal agregar paciente
10. ✅ **AddAppointmentModal.jsx** - Modal agregar cita
11. ✅ **AddStaffModal.jsx** - Modal agregar staff
12. ✅ **AddProductModal.jsx** - Modal agregar producto
13. ✅ **AddServiceModal.jsx** - Modal agregar servicio
14. ✅ **PatientClinicalRecord.jsx** - Expediente clínico
15. ✅ **CreateInvoiceModal.jsx** - Modal crear factura
16. ✅ **NotificationManagement.jsx** - Gestión de notificaciones

### Componentes de Catálogos

- **Vaccines Catalog** (vacunas_catalog)
- **Medications Catalog** (medications_catalog)

---

## 🎯 Ejemplos de Uso

### Ejemplo 1: Consulta Simple

```javascript
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery } from '../lib/supabaseClient';

const MyComponent = () => {
    const { tenantId } = useTenant();
    
    useEffect(() => {
        const fetchData = async () => {
            const { data, error } = await getTenantQuery('appointments', tenantId)
                .eq('status', 'Pendiente')
                .order('date', { ascending: true });
            
            if (error) console.error(error);
            else setAppointments(data);
        };
        
        fetchData();
    }, [tenantId]);
};
```

### Ejemplo 2: Insertar con Tenant

```javascript
import { useTenant } from '../contexts/TenantContext';
import { insertWithTenant } from '../lib/supabaseClient';

const handleSave = async (formData) => {
    const { tenantId } = useTenant();
    
    const { data, error } = await insertWithTenant(
        'patients',
        {
            name: formData.name,
            species: formData.species,
            // ... otros campos
        },
        tenantId
    );
    
    if (error) {
        alert('Error: ' + error.message);
    } else {
        alert('Paciente guardado correctamente');
    }
};
```

### Ejemplo 3: Actualizar con Verificación

```javascript
import { useTenant } from '../contexts/TenantContext';
import { updateWithTenant } from '../lib/supabaseClient';

const handleUpdate = async (id, updates) => {
    const { tenantId } = useTenant();
    
    const { error } = await updateWithTenant(
        'patients',
        id,
        updates,
        tenantId
    );
    
    if (error) {
        alert('Error: ' + error.message);
    }
};
```

### Ejemplo 4: Consulta con Join

```javascript
const { tenantId } = useTenant();

const { data } = await supabase
    .from('patients')
    .select(`
        *,
        owners (
            name,
            email,
            phone
        )
    `)
    .eq('tenant_id', tenantId)
    .eq('status', 'Sano');
```

---

## ⚠️ Consideraciones Importantes

### 1. Tenant ID Siempre Requerido

**NUNCA** hacer consultas sin `tenant_id`. Siempre usar:
- `getTenantQuery()` para SELECT
- `insertWithTenant()` para INSERT
- `updateWithTenant()` para UPDATE
- `deleteWithTenant()` para DELETE

### 2. Unicidad por Tenant

Los constraints de unicidad ahora son **por tenant**:
- `owners.name` es único por tenant (no global)
- `staff.email` es único por tenant (no global)
- `medical_record_number` es único por tenant (no global)

### 3. Catálogos Compartidos vs. Personalizados

- **Vaccines Catalog** y **Medications Catalog** tienen `tenant_id` pero pueden ser compartidos
- Si quieres catálogos globales, filtra por `tenant_id IS NULL`
- Si quieres catálogos personalizados, filtra por `tenant_id = currentTenantId`

### 4. Migración de Datos Existentes

El script SQL crea un tenant por defecto y asigna todos los datos existentes a ese tenant. Después de ejecutar el script:
- Todos los datos existentes pertenecen al tenant "Veterinaria Principal"
- Puedes crear nuevos tenants y empezar a usarlos
- Los datos antiguos permanecen en el tenant por defecto

---

## 🚀 Próximos Pasos

1. ✅ Ejecutar `supabase_multi_tenant_schema.sql` en Supabase
2. ✅ Verificar que el TenantSelector aparece en el header
3. ⏳ Actualizar cada componente según los ejemplos
4. ⏳ Probar crear múltiples tenants y verificar aislamiento de datos
5. ⏳ Implementar autenticación de usuarios por tenant (opcional)

---

## 📞 Soporte

Si tienes dudas sobre la implementación multi-tenant, consulta esta guía o revisa los ejemplos en los componentes actualizados.
