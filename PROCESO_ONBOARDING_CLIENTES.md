# 🚀 Proceso de Onboarding para Nuevos Clientes - Paso a Paso

## 📖 Resumen Ejecutivo

Este documento explica el proceso completo para que un nuevo cliente (veterinaria) pueda comenzar a usar Foxy VMS desde cero, viendo la aplicación como un "canvas en blanco" que va llenando con sus propios datos.

---

## 🎯 Escenario: Cliente Nuevo Compra la App

### **Situación Inicial:**
- Cliente acaba de adquirir Foxy VMS
- No tiene datos previos
- Necesita configurar su veterinaria
- Necesita aprender a usar la aplicación

---

## 📋 Proceso Completo (Paso a Paso)

### **ETAPA 1: Acceso Inicial (5 minutos)**

#### 1.1 Cliente Accede por Primera Vez

**Lo que ve el cliente:**
- Pantalla de carga
- Si no hay tenant seleccionado → Selector de Tenant aparece automáticamente

#### 1.2 Crear o Seleccionar Veterinaria

**Opciones:**
- **Opción A:** El desarrollador ya creó el tenant → Cliente solo selecciona
- **Opción B:** Cliente crea su propio tenant:
  1. Click en el selector de tenant (header)
  2. Click en "Crear Nueva"
  3. Ingresar nombre básico (ej: "Clínica Veterinaria San José")
  4. El sistema crea el tenant automáticamente

**Resultado:** Tenant creado y seleccionado

---

### **ETAPA 2: Setup Wizard (10-15 minutos)**

#### 2.1 Aparece Automáticamente el Setup Wizard

**Condición:** El sistema detecta que `settings.setup_completed !== true`

**Paso 1: Información de la Veterinaria**
```
┌─────────────────────────────────────┐
│  Bienvenido a Foxy VMS              │
│  Configura tu veterinaria en 3 pasos│
├─────────────────────────────────────┤
│  [●]──[○]──[○]  Paso 1 de 3        │
├─────────────────────────────────────┤
│  Información de la Veterinaria      │
│                                      │
│  Nombre de la Veterinaria *         │
│  [Clínica Veterinaria San José]    │
│                                      │
│  Razón Social                       │
│  [Clínica Veterinaria San José S.A.]│
│                                      │
│  Cédula Jurídica                    │
│  [3-101-123456]                     │
│                                      │
│  [Anterior]        [Siguiente →]   │
└─────────────────────────────────────┘
```

**Datos a ingresar:**
- ✅ Nombre de la veterinaria (requerido)
- Razón social (opcional)
- Cédula jurídica (opcional)

**Click en "Siguiente"**

---

#### 2.2 Paso 2: Ubicación y Contacto

```
┌─────────────────────────────────────┐
│  [●]──[●]──[○]  Paso 2 de 3        │
├─────────────────────────────────────┤
│  Ubicación y Contacto               │
│                                      │
│  Provincia *                        │
│  [▼ 1. SAN JOSÉ]                    │
│  Determina el formato de expedientes│
│                                      │
│  Dirección                          │
│  [Av. Central, San José...]        │
│                                      │
│  Email              Teléfono       │
│  [contacto@...]     [+506 2222...]  │
│                                      │
│  [← Anterior]      [Siguiente →]   │
└─────────────────────────────────────┘
```

**Datos a ingresar:**
- ✅ Provincia (requerido - importante para expedientes)
- Dirección (opcional)
- Email (opcional)
- Teléfono (opcional)

**Click en "Siguiente"**

---

#### 2.3 Paso 3: Revisión y Finalización

```
┌─────────────────────────────────────┐
│  [●]──[●]──[●]  Paso 3 de 3        │
├─────────────────────────────────────┤
│  ¡Todo Listo!                       │
│                                      │
│  Revisa la información:             │
│                                      │
│  Información de la Veterinaria      │
│  • Nombre: Clínica Veterinaria...  │
│  • Razón Social: Clínica... S.A.   │
│                                      │
│  Ubicación y Contacto               │
│  • Provincia: SAN JOSÉ              │
│  • Dirección: Av. Central...        │
│  • Email: contacto@...              │
│                                      │
│  Próximos Pasos:                    │
│  • Agregar personal clínico         │
│  • Registrar primeros pacientes     │
│  • Configurar inventario            │
│  • Crear servicios                  │
│  • Agendar citas                    │
│                                      │
│  [← Anterior]  [✓ Completar]       │
└─────────────────────────────────────┘
```

**Acción:** Click en "Completar Configuración"

**Resultado:** 
- ✅ Setup marcado como completo
- ✅ Información guardada
- ✅ Wizard desaparece
- ✅ Welcome Screen aparece (si no hay datos)

---

### **ETAPA 3: Welcome Screen - Canvas en Blanco (5 minutos)**

#### 3.1 Pantalla de Bienvenida

**Condición:** Tenant configurado pero sin datos

```
┌─────────────────────────────────────────────┐
│         🐾 Foxy VMS                         │
│    ¡Bienvenido a Foxy VMS!                  │
│    Clínica Veterinaria San José             │
├─────────────────────────────────────────────┤
│                                             │
│            🚀                               │
│        Tu Canvas en Blanco                  │
│                                             │
│  Tu veterinaria está lista para comenzar.  │
│  Empieza configurando los elementos básicos:│
│                                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐ │
│  │  🩺      │  │  🐾      │  │  📦      │ │
│  │ Agregar │  │ Registrar│  │ Configurar│ │
│  │  Staff  │  │ Paciente │  │Inventario │ │
│  └──────────┘  └──────────┘  └──────────┘ │
│                                             │
│  ┌──────────┐  ┌──────────┐               │
│  │  📋      │  │  📅      │               │
│  │ Crear    │  │ Agendar  │               │
│  │ Servicios│  │ Primera  │               │
│  │          │  │   Cita   │               │
│  └──────────┘  └──────────┘               │
│                                             │
│  ¿Necesitas Ayuda?                         │
│  [📖 Ver Guía]  [🎧 Contactar Soporte]   │
└─────────────────────────────────────────────┘
```

**Acciones Disponibles:**
1. **Agregar Staff** → Abre modal de agregar staff
2. **Registrar Paciente** → Abre modal de nuevo paciente
3. **Configurar Inventario** → Va a módulo de inventario
4. **Crear Servicios** → Va a módulo de servicios
5. **Agendar Primera Cita** → Abre modal de nueva cita

**Resultado:** Cliente puede comenzar a agregar datos inmediatamente

---

### **ETAPA 4: Primeros Datos (30-45 minutos)**

#### 4.1 Agregar Staff (Recomendado Primero)

**Por qué primero:** Necesitas veterinarios para asignar citas y expedientes

**Pasos:**
1. Click en "Agregar Staff" desde Welcome Screen
2. O ir a "Staff Clínico" → "Agregar Staff"
3. Completar formulario
4. Guardar

**Mínimo recomendado:** 1 veterinario

---

#### 4.2 Registrar Primeros Pacientes

**Pasos:**
1. Click en "Registrar Paciente" desde Welcome Screen
2. Completar información de mascota y dueño
3. **Importante:** Seleccionar provincia del dueño (determina formato de expediente)
4. Guardar

**Mínimo recomendado:** 3-5 pacientes para empezar

---

#### 4.3 Configurar Inventario Básico

**Pasos:**
1. Click en "Configurar Inventario"
2. Agregar productos básicos:
   - Medicamentos comunes
   - Vacunas
   - Materiales de curación
   - Alimentos especiales
3. Configurar stock mínimo para alertas

**Mínimo recomendado:** 10-15 productos básicos

---

#### 4.4 Crear Servicios

**Pasos:**
1. Click en "Crear Servicios"
2. Crear servicios básicos:
   - Consulta general
   - Vacunación
   - Desparasitación
   - Cirugía
   - Baño y grooming
3. Definir precios

**Mínimo recomendado:** 5-7 servicios básicos

---

#### 4.5 Agendar Primera Cita

**Pasos:**
1. Click en "Agendar Primera Cita"
2. Seleccionar paciente
3. Seleccionar fecha y hora
4. Seleccionar servicio
5. Asignar veterinario
6. Guardar

**Resultado:** Primera cita agendada

---

### **ETAPA 5: Uso Normal (Después de Datos Iniciales)**

Una vez el cliente tiene datos básicos:

1. **Welcome Screen desaparece** automáticamente
2. **Dashboard normal aparece** con estadísticas
3. Cliente puede usar todas las funcionalidades normalmente

---

## 🎓 Guía de Capacitación para el Cliente

### **Sesión 1: Introducción (30 minutos)**

#### Objetivos:
- Entender qué es Foxy VMS
- Conocer la estructura de la aplicación
- Completar configuración inicial

#### Contenido:
1. **Presentación de Foxy VMS**
   - ¿Qué es?
   - ¿Qué puede hacer?
   - Beneficios principales

2. **Navegación Básica**
   - Sidebar y menú principal
   - Cambio de módulos
   - Selector de tenant

3. **Setup Wizard**
   - Completar información de la veterinaria
   - Importancia de la provincia
   - Guardar configuración

---

### **Sesión 2: Operaciones Básicas (45 minutos)**

#### Objetivos:
- Aprender a registrar pacientes
- Aprender a agendar citas
- Aprender a crear expedientes

#### Contenido:
1. **Gestión de Pacientes**
   - Registrar nuevo paciente
   - Importar desde otra veterinaria
   - Ver expediente clínico

2. **Agenda de Citas**
   - Agendar nueva cita
   - Gestionar estados
   - Ver calendario y lista

3. **Expediente Clínico**
   - Crear nota SOAP
   - Registrar vacunación
   - Registrar desparasitación

---

### **Sesión 3: Inventario y Servicios (30 minutos)**

#### Objetivos:
- Configurar inventario
- Crear servicios
- Gestionar productos

#### Contenido:
1. **Inventario**
   - Agregar productos
   - Configurar stock mínimo
   - Ver alertas de stock bajo

2. **Servicios**
   - Crear servicios
   - Definir precios
   - Organizar por categorías

---

### **Sesión 4: Facturación y Cierre (30 minutos)**

#### Objetivos:
- Aprender a facturar
- Realizar cierre de caja
- Entender reportes

#### Contenido:
1. **Facturación**
   - Crear factura
   - Agregar servicios y productos
   - Seleccionar método de pago

2. **Cierre de Caja**
   - Revisar ingresos
   - Agregar egresos
   - Conteo físico
   - Guardar cierre

3. **Reportes**
   - Ver métricas básicas
   - Entender gráficos
   - Exportar datos

---

## 📝 Checklist de Capacitación

### Para el Desarrollador/Administrador:

**Antes de la Capacitación:**
- [ ] Crear tenant para el cliente
- [ ] Verificar que Setup Wizard funciona
- [ ] Verificar que Welcome Screen funciona
- [ ] Preparar datos de ejemplo (opcional)

**Durante la Capacitación:**
- [ ] Explicar concepto de multi-tenant
- [ ] Guiar en Setup Wizard
- [ ] Demostrar cada módulo principal
- [ ] Responder preguntas

**Después de la Capacitación:**
- [ ] Verificar que cliente completó setup
- [ ] Verificar que cliente agregó datos básicos
- [ ] Proporcionar recursos adicionales
- [ ] Establecer seguimiento

---

### Para el Cliente (Veterinaria):

**Configuración Inicial:**
- [ ] Completar Setup Wizard
- [ ] Verificar información guardada

**Datos Básicos (Primera Semana):**
- [ ] Agregar al menos 2 veterinarios
- [ ] Registrar al menos 10 pacientes
- [ ] Agregar al menos 20 productos
- [ ] Crear al menos 8 servicios
- [ ] Agendar al menos 5 citas

**Operaciones (Primera Semana):**
- [ ] Crear al menos 3 expedientes clínicos
- [ ] Registrar al menos 5 vacunaciones
- [ ] Crear al menos 3 facturas
- [ ] Realizar al menos 1 cierre de caja

**Verificación:**
- [ ] Revisar reportes
- [ ] Verificar que todo funciona correctamente
- [ ] Contactar soporte si hay dudas

---

## 🔄 Flujo Visual Completo

```
┌─────────────────────────────────────────┐
│  1. Cliente Accede                      │
│     ↓                                   │
│  2. ¿Tiene tenant?                     │
│     NO → Crear/Seleccionar tenant      │
│     SÍ → Continuar                     │
│     ↓                                   │
│  3. ¿Setup completo?                   │
│     NO → Setup Wizard (3 pasos)        │
│     SÍ → Continuar                     │
│     ↓                                   │
│  4. ¿Tiene datos?                       │
│     NO → Welcome Screen (Canvas)       │
│     SÍ → Dashboard Normal              │
│     ↓                                   │
│  5. Cliente Agrega Datos                │
│     ↓                                   │
│  6. Welcome Screen desaparece           │
│     ↓                                   │
│  7. Uso Normal de la App               │
└─────────────────────────────────────────┘
```

---

## 💡 Tips para el Desarrollador

### 1. Preparación Pre-Capacitación
- Crear tenant de prueba para demostración
- Tener datos de ejemplo listos
- Preparar presentación breve (10-15 min)

### 2. Durante la Capacitación
- Empezar con Setup Wizard (es lo primero que ven)
- Mostrar Welcome Screen y explicar el concepto de "canvas en blanco"
- Guiar paso a paso en cada acción rápida
- Ser paciente, es la primera vez que usan la app

### 3. Seguimiento Post-Capacitación
- Verificar que completaron setup
- Revisar que agregaron datos básicos
- Ofrecer sesión de seguimiento después de 1 semana
- Estar disponible para preguntas

---

## 🎯 Objetivos de Onboarding

### Objetivo Principal:
**Que el cliente pueda usar la aplicación de forma independiente después de la capacitación**

### Objetivos Específicos:
1. ✅ Cliente completa configuración inicial
2. ✅ Cliente entiende la estructura multi-tenant
3. ✅ Cliente puede agregar datos básicos
4. ✅ Cliente puede realizar operaciones principales
5. ✅ Cliente sabe dónde buscar ayuda

---

## 📞 Recursos de Soporte

### Para el Cliente:
- **Welcome Screen:** Botones de ayuda integrados
- **Guía de Inicio Rápido:** Disponible en la app
- **Soporte Técnico:** Contacto desde la aplicación

### Para el Desarrollador:
- **Documentación Técnica:** `GUIA_MULTI_TENANT.md`
- **Resumen de Implementación:** `RESUMEN_MULTI_TENANT.md`
- **Este documento:** `PROCESO_ONBOARDING_CLIENTES.md`

---

## ✅ Verificación Final

Después del onboarding, el cliente debe poder:
- [ ] Acceder a su veterinaria (tenant)
- [ ] Ver su información configurada
- [ ] Agregar pacientes sin ayuda
- [ ] Agendar citas sin ayuda
- [ ] Crear expedientes clínicos básicos
- [ ] Facturar servicios
- [ ] Realizar cierre de caja
- [ ] Ver reportes básicos

Si el cliente puede hacer todo lo anterior, el onboarding fue exitoso. 🎉
