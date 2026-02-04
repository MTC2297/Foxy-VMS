# 👑 Guía de MotherVet - Sistema de Gestión Multi-Tenant

## 📖 Resumen

MotherVet es el sistema de gestión principal que permite administrar todas las veterinarias clientes de Foxy VMS. Como desarrollador/gestor, tienes acceso completo a todas las funcionalidades de gestión.

---

## 🎯 Funcionalidades Principales

### 1. **Gestión de Veterinarias**
- **Agregar nuevas veterinarias**: Crea nuevas veterinarias clientes con toda su información
- **Ver todas las veterinarias**: Lista completa de todas las veterinarias registradas
- **Acceder a cualquier veterinaria**: Puedes cambiar de contexto y acceder a la aplicación de cualquier veterinaria
- **Activar/Desactivar veterinarias**: Controla qué veterinarias están activas

### 2. **Control de Servicios por Veterinaria**
- **Habilitar/Deshabilitar módulos**: Controla qué servicios puede usar cada veterinaria:
  - Agenda de Citas
  - Pacientes y Dueños
  - Staff Clínico
  - Inventario
  - Servicios
  - Facturación
  - Inteligencia de Negocio
  - Cierre de Caja

### 3. **Acceso Universal**
- Como MotherVet, puedes acceder a la aplicación de cualquier veterinaria
- Todos los cambios que hagas se aplican a esa veterinaria específica
- Puedes ver y gestionar todos los datos de cualquier cliente

---

## 🚀 Cómo Usar MotherVet

### **Acceso Inicial**

1. **Identificación Automática**:
   - El sistema detecta automáticamente si eres MotherVet
   - El ID de MotherVet es: `00000000-0000-0000-0000-000000000001`
   - El nombre debe ser exactamente: `MotherVet`

2. **Mensaje de Bienvenida**:
   - Como MotherVet, verás: "Bienvenido, King of Pirates"
   - Los clientes ven su nombre normal

### **Gestión de Veterinarias**

1. **Ir a "Gestión de Veterinarias"**:
   - Click en el sidebar en "Gestión de Veterinarias" (solo visible para MotherVet)
   - Verás todas las veterinarias registradas

2. **Agregar Nueva Veterinaria**:
   - Click en "Agregar Veterinaria"
   - Completa el formulario:
     - Nombre de la veterinaria (requerido)
     - Razón social (opcional)
     - Email, teléfono, dirección
     - Provincia (importante para números de expediente)
     - Cédula jurídica
   - Click en "Crear Veterinaria"

3. **Acceder a una Veterinaria**:
   - En la tarjeta de la veterinaria, click en el botón de flecha (→)
   - Se cambia el contexto a esa veterinaria
   - Ahora trabajas como si fueras esa veterinaria

4. **Activar/Desactivar Veterinaria**:
   - Click en el toggle switch en la tarjeta
   - Las veterinarias inactivas no pueden acceder al sistema

### **Control de Servicios**

1. **Habilitar/Deshabilitar Servicios**:
   - En la tarjeta de cada veterinaria, verás "Servicios Habilitados"
   - Cada servicio tiene un toggle switch
   - Click para activar/desactivar

2. **Servicios Disponibles**:
   - **Agenda de Citas**: Gestión de citas
   - **Pacientes y Dueños**: Registro de pacientes
   - **Staff Clínico**: Gestión de personal
   - **Inventario**: Control de productos
   - **Servicios**: Catálogo de servicios
   - **Facturación**: Sistema de facturación
   - **Inteligencia de Negocio**: Reportes y métricas
   - **Cierre de Caja**: Cierres de caja

---

## 🔐 Seguridad y Aislamiento

### **Para Clientes (Veterinarias Normales)**:
- **No pueden ver otras veterinarias**: El selector de tenant solo muestra su propia veterinaria
- **No tienen acceso a MotherVet**: No pueden acceder al módulo de gestión
- **Datos completamente aislados**: Solo ven sus propios datos

### **Para MotherVet**:
- **Acceso completo**: Puedes ver y gestionar todas las veterinarias
- **Cambio de contexto**: Puedes cambiar entre veterinarias fácilmente
- **Control total**: Puedes activar/desactivar servicios y veterinarias

---

## 📋 Checklist de Configuración

### **Paso 1: Crear MotherVet en la Base de Datos**

Ejecuta este SQL en Supabase:

```sql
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
```

### **Paso 2: Verificar Acceso**

1. Inicia sesión en la aplicación
2. El sistema debería detectar automáticamente que eres MotherVet
3. Verás "Bienvenido, King of Pirates"
4. Verás el módulo "Gestión de Veterinarias" en el sidebar

### **Paso 3: Crear Primera Veterinaria Cliente**

1. Ve a "Gestión de Veterinarias"
2. Click en "Agregar Veterinaria"
3. Completa el formulario
4. Guarda

### **Paso 4: Configurar Servicios**

1. En la tarjeta de la veterinaria, configura qué servicios están habilitados
2. Por defecto, todos están habilitados
3. Puedes deshabilitar servicios específicos según el plan del cliente

---

## 🎨 Interfaz de Usuario

### **Sidebar para MotherVet**:
- Dashboard
- **Gestión de Veterinarias** (solo MotherVet)
- Agenda de Citas
- Facturación
- Pacientes y Dueños
- Staff Clínico
- Inventario / Farmacia
- Servicios
- Inteligencia de Negocio
- Cierre de Caja

### **Sidebar para Clientes**:
- Dashboard
- Agenda de Citas
- Facturación
- Pacientes y Dueños
- Staff Clínico
- Inventario / Farmacia
- Servicios
- Inteligencia de Negocio
- Cierre de Caja
- **Soporte** (solo clientes)

---

## 💡 Tips y Mejores Prácticas

1. **Nombres Únicos**: Asegúrate de que cada veterinaria tenga un nombre único
2. **Provincia Importante**: La provincia determina el formato de números de expediente
3. **Servicios por Plan**: Deshabilita servicios según el plan que tenga cada cliente
4. **Testing**: Usa MotherVet para probar funcionalidades antes de que los clientes las vean
5. **Soporte**: Los clientes pueden contactarte a través del módulo "Soporte"

---

## 🔄 Flujo de Trabajo Típico

1. **Nuevo Cliente**:
   - Crear veterinaria en "Gestión de Veterinarias"
   - Configurar servicios habilitados
   - Activar la veterinaria
   - El cliente puede comenzar a usar la aplicación

2. **Soporte a Cliente**:
   - Cliente reporta problema en "Soporte"
   - Tú accedes a su veterinaria desde MotherVet
   - Revisas y solucionas el problema
   - Cambias de vuelta a MotherVet

3. **Actualizaciones**:
   - Haces cambios en tu código
   - Los cambios se aplican automáticamente a todas las veterinarias
   - No necesitas hacer cambios individuales

---

## ⚠️ Notas Importantes

- **MotherVet ID**: El ID `00000000-0000-0000-0000-000000000001` es fijo y no debe cambiarse
- **Nombre Exacto**: El nombre debe ser exactamente "MotherVet" (case-sensitive)
- **Aislamiento de Datos**: Los clientes nunca ven datos de otras veterinarias
- **Servicios Deshabilitados**: Si un servicio está deshabilitado, el módulo no aparece en el sidebar del cliente

---

## 🐛 Troubleshooting

### **No veo "Gestión de Veterinarias"**:
- Verifica que el tenant actual sea MotherVet
- Verifica que el ID sea `00000000-0000-0000-0000-000000000001`
- Verifica que el nombre sea exactamente "MotherVet"

### **No puedo crear veterinarias**:
- Verifica las políticas RLS en Supabase
- Asegúrate de tener permisos de INSERT en la tabla `tenants`

### **Los clientes ven otras veterinarias**:
- Verifica que el filtro en `TenantSelector` esté funcionando
- Los clientes solo deben ver su propia veterinaria

---

## 📞 Soporte

Para más información o ayuda, contacta al equipo de desarrollo.
