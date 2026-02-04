# 🎓 Guía de Onboarding para Nuevos Clientes (Veterinarias)

Esta guía explica el proceso completo para que nuevos clientes (veterinarias) puedan comenzar a usar Foxy VMS desde cero.

---

## 📋 Proceso Completo de Onboarding

### **Fase 1: Creación del Tenant (Veterinaria)**

#### Como Desarrollador/Administrador:

1. **Crear el Tenant en Supabase** (Opcional - puede hacerse desde la app)
   ```sql
   INSERT INTO tenants (name, business_name, email, phone, province, is_active)
   VALUES ('Clínica Veterinaria XYZ', 'Clínica Veterinaria XYZ S.A.', 'contacto@xyz.com', '+506 2222-2222', '1', true);
   ```

2. **O desde la aplicación:**
   - El cliente puede crear su propio tenant usando el `TenantSelector`
   - Click en "Crear Nueva" veterinaria
   - Ingresar nombre básico

---

### **Fase 2: Primera Configuración (Setup Wizard)**

Cuando un cliente nuevo accede por primera vez:

#### **Paso 1: Información de la Veterinaria**
- Nombre de la veterinaria (requerido)
- Razón social (opcional)
- Cédula jurídica / Número fiscal (opcional)

#### **Paso 2: Ubicación y Contacto**
- Provincia (requerido - determina formato de expedientes)
- Dirección
- Email
- Teléfono

#### **Paso 3: Revisión y Finalización**
- Revisar toda la información ingresada
- Ver próximos pasos sugeridos
- Completar configuración

**Resultado:** El tenant queda configurado y listo para usar.

---

### **Fase 3: Canvas en Blanco (Welcome Screen)**

Después de completar el setup, si el tenant no tiene datos, se muestra la **Welcome Screen** con:

#### **Estado Vacío:**
- Mensaje de bienvenida personalizado
- Acciones rápidas para comenzar:
  1. 🩺 Agregar Staff
  2. 🐾 Registrar Paciente
  3. 📦 Configurar Inventario
  4. 📋 Crear Servicios
  5. 📅 Agendar Primera Cita

#### **Estado con Datos:**
- Estadísticas rápidas (pacientes, citas, staff, productos)
- Botón para ir al Dashboard principal

---

## 🎯 Flujo de Usuario para Nuevo Cliente

```
1. Cliente accede a la aplicación
   ↓
2. Si no hay tenant seleccionado → Seleccionar o crear tenant
   ↓
3. Si el tenant no tiene setup completo → Setup Wizard (3 pasos)
   ↓
4. Si el tenant está vacío (sin datos) → Welcome Screen
   ↓
5. Cliente comienza a agregar datos usando las acciones rápidas
   ↓
6. Una vez tiene datos, ve el Dashboard normal
```

---

## 📚 Guía de Capacitación para Clientes

### **Módulo 1: Configuración Inicial (15 minutos)**

#### 1.1 Completar Información de la Veterinaria
- **Objetivo:** Configurar datos básicos de la veterinaria
- **Pasos:**
  1. Ingresar nombre de la veterinaria
  2. Agregar razón social (si aplica)
  3. Agregar cédula jurídica (si aplica)
  4. Seleccionar provincia
  5. Agregar dirección, email y teléfono

**Resultado esperado:** Veterinaria configurada correctamente

---

### **Módulo 2: Configuración del Personal (20 minutos)**

#### 2.1 Agregar Staff Clínico
- **Objetivo:** Registrar el equipo médico de la veterinaria
- **Pasos:**
  1. Ir a "Staff Clínico"
  2. Click en "Agregar Staff"
  3. Completar información:
     - Nombre completo
     - Rol (Veterinario, Asistente, etc.)
     - Especialidad
     - Email
     - Foto (opcional)
  4. Guardar

**Resultado esperado:** Al menos 1 veterinario registrado

---

### **Módulo 3: Registro de Pacientes (25 minutos)**

#### 3.1 Registrar Primer Paciente
- **Objetivo:** Agregar pacientes y sus dueños al sistema
- **Pasos:**
  1. Ir a "Pacientes y Dueños"
  2. Click en "Nuevo Paciente"
  3. **Información de la Mascota:**
     - Nombre
     - Especie (Perro, Gato, Otro)
     - Raza
     - Sexo
     - Fecha de nacimiento
     - Color / Señas particulares
     - Estado reproductivo
     - Estado de salud
     - Foto (opcional)
  
  4. **Información del Dueño:**
     - Nombre completo
     - Email
     - Teléfono
     - Dirección
     - Cédula (opcional)
     - Provincia de residencia
  
  5. Guardar

**Resultado esperado:** Al menos 1 paciente registrado con su dueño

#### 3.2 Importar Paciente desde Otra Veterinaria
- **Objetivo:** Importar datos de pacientes de otras veterinarias
- **Pasos:**
  1. En el modal "Nuevo Paciente"
  2. Buscar campo "Importar desde Número de Expediente"
  3. Ingresar número de expediente (ej: EXP-7-0000-0001)
  4. Presionar Enter o hacer click fuera del campo
  5. El sistema carga automáticamente toda la información
  6. Revisar y ajustar si es necesario
  7. Guardar

**Resultado esperado:** Paciente importado correctamente

---

### **Módulo 4: Configuración de Inventario (20 minutos)**

#### 4.1 Agregar Productos al Inventario
- **Objetivo:** Registrar productos, medicamentos y suministros
- **Pasos:**
  1. Ir a "Inventario / Farmacia"
  2. Click en "Agregar Producto"
  3. Completar información:
     - Nombre del producto
     - Categoría
     - Stock inicial
     - Unidad de medida
     - Precio
     - Stock mínimo (para alertas)
     - Costo unitario
  4. Guardar

**Resultado esperado:** Al menos 5-10 productos básicos registrados

---

### **Módulo 5: Creación de Servicios (15 minutos)**

#### 5.1 Definir Servicios Veterinarios
- **Objetivo:** Crear el catálogo de servicios que ofrece la veterinaria
- **Pasos:**
  1. Ir a "Servicios"
  2. Click en "Nuevo Servicio"
  3. Completar información:
     - Nombre del servicio
     - Descripción
     - Categoría
     - Precio
     - Duración (en minutos)
  4. Guardar

**Ejemplos de servicios:**
- Consulta general
- Vacunación
- Desparasitación
- Cirugía
- Baño y grooming
- Exámenes de laboratorio

**Resultado esperado:** Al menos 5 servicios básicos creados

---

### **Módulo 6: Gestión de Citas (20 minutos)**

#### 6.1 Agendar Primera Cita
- **Objetivo:** Agendar una cita para un paciente
- **Pasos:**
  1. Ir a "Agenda de Citas"
  2. Click en "Nueva Cita"
  3. Seleccionar:
     - Paciente (de la lista)
     - Fecha
     - Hora
     - Tipo de servicio
     - Veterinario responsable
  4. Guardar

**Resultado esperado:** Al menos 1 cita agendada

#### 6.2 Gestionar Estados de Citas
- **Estados disponibles:**
  - Pendiente
  - Confirmada
  - En Proceso
  - Completada
  - Cancelada

---

### **Módulo 7: Expediente Clínico (30 minutos)**

#### 7.1 Crear Primera Nota Clínica (SOAP)
- **Objetivo:** Registrar la primera evaluación de un paciente
- **Pasos:**
  1. Ir a "Pacientes y Dueños"
  2. Seleccionar un paciente
  3. Click en "Ver Expediente"
  4. Ir a pestaña "Nueva Evaluación SOAP"
  5. Completar:
     - **Subjetivo:** Lo que el dueño reporta
     - **Objetivo:** Lo que observas (signos vitales, examen físico)
     - **Análisis:** Diagnóstico o evaluación
     - **Plan:** Tratamiento o seguimiento
  6. Agregar signos vitales (peso, temperatura, etc.)
  7. Guardar

**Resultado esperado:** Primera nota clínica creada

#### 7.2 Registrar Vacunación
- **Pasos:**
  1. En el expediente, ir a "Vacunaciones"
  2. Click en "Agregar Vacunación"
  3. Seleccionar vacuna del catálogo
  4. Ingresar número de dosis, fecha, precio
  5. Guardar

#### 7.3 Registrar Desparasitación
- Similar al proceso de vacunación

---

### **Módulo 8: Facturación (25 minutos)**

#### 8.1 Crear Primera Factura
- **Objetivo:** Facturar servicios y productos
- **Pasos:**
  1. Ir a "Facturación"
  2. Click en "Facturar"
  3. Seleccionar paciente
  4. Agregar servicios y productos
  5. Seleccionar método de pago
  6. Generar factura

**Resultado esperado:** Primera factura creada

---

### **Módulo 9: Cierre de Caja (20 minutos)**

#### 9.1 Realizar Primer Cierre de Caja
- **Objetivo:** Cerrar la caja del día
- **Pasos:**
  1. Ir a "Cierre de Caja"
  2. Revisar ingresos del día
  3. Agregar egresos si los hay
  4. Ingresar conteo físico de efectivo
  5. Verificar diferencias
  6. Guardar cierre

**Resultado esperado:** Primer cierre de caja realizado

---

### **Módulo 10: Inteligencia de Negocio (15 minutos)**

#### 10.1 Revisar Reportes y Métricas
- **Objetivo:** Entender el rendimiento del negocio
- **Métricas disponibles:**
  - Ingresos totales
  - Ticket promedio
  - Total de ventas
  - Servicios más vendidos
  - Clientes recurrentes
  - Tasa de asistencia
  - Métricas de mascotas

**Resultado esperado:** Cliente entiende cómo leer los reportes

---

## 🎬 Checklist de Onboarding

### Para el Desarrollador/Administrador:

- [ ] Crear tenant para el cliente (o darle acceso para crearlo)
- [ ] Verificar que el Setup Wizard aparece al primer acceso
- [ ] Verificar que el Welcome Screen aparece cuando está vacío
- [ ] Proporcionar credenciales de acceso (si hay autenticación)

### Para el Cliente (Veterinaria):

#### Configuración Inicial:
- [ ] Completar Setup Wizard (3 pasos)
- [ ] Verificar información guardada correctamente

#### Datos Básicos:
- [ ] Agregar al menos 1 veterinario (Staff)
- [ ] Registrar al menos 3 pacientes
- [ ] Agregar al menos 10 productos al inventario
- [ ] Crear al menos 5 servicios

#### Operaciones Básicas:
- [ ] Agendar al menos 1 cita
- [ ] Crear al menos 1 expediente clínico
- [ ] Registrar al menos 1 vacunación
- [ ] Crear al menos 1 factura
- [ ] Realizar al menos 1 cierre de caja

#### Verificación:
- [ ] Revisar reportes en Inteligencia de Negocio
- [ ] Verificar que los datos se guardan correctamente
- [ ] Probar cambio de tenant (si tiene múltiples veterinarias)

---

## 📞 Soporte y Recursos

### Recursos Disponibles:

1. **Guía de Inicio Rápido** (en la Welcome Screen)
2. **Tooltips en la aplicación** (hover sobre iconos)
3. **Soporte técnico** (contacto desde la app)

### Puntos de Contacto:

- **Email de soporte:** soporte@foxyvms.com
- **Documentación:** [URL de documentación]
- **Videos tutoriales:** [URL de videos]

---

## ⚠️ Puntos Importantes

### 1. Aislamiento de Datos
- Cada veterinaria (tenant) solo ve sus propios datos
- No puede acceder a datos de otras veterinarias
- Los números de expediente son únicos por tenant

### 2. Importación de Datos
- Puedes importar pacientes de otras veterinarias usando el número de expediente
- La información se carga automáticamente
- Puedes editarla antes de guardar

### 3. Configuración Inicial
- El Setup Wizard solo aparece la primera vez
- Puedes modificar la información después desde configuración
- La provincia es importante: determina el formato de expedientes

### 4. Canvas en Blanco
- La Welcome Screen aparece cuando no hay datos
- Una vez agregas datos, desaparece automáticamente
- Puedes volver a verla desde el Dashboard si lo deseas

---

## 🚀 Próximos Pasos Después del Onboarding

1. **Capacitar al equipo** en el uso de la aplicación
2. **Migrar datos existentes** (si los hay)
3. **Configurar notificaciones automáticas**
4. **Personalizar servicios y precios**
5. **Establecer rutinas diarias** (cierre de caja, etc.)

---

## 📝 Notas para el Desarrollador

- El sistema detecta automáticamente si un tenant necesita setup
- El Welcome Screen se muestra solo cuando `activeTab === 'overview'` y no hay datos
- Los clientes pueden crear múltiples tenants si tienen varias veterinarias
- Cada tenant es completamente independiente
