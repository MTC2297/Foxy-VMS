# 📋 Instrucciones: Módulo de Procedimientos Quirúrgicos

## 🎯 Objetivo
Implementar un módulo completo para registrar y gestionar procedimientos quirúrgicos realizados a los pacientes, incluyendo protocolo anestésico, monitoreo, hallazgos y manejo postoperatorio.

---

## 📝 Paso 1: Ejecutar el Script SQL

1. **Abre Supabase Dashboard**
   - Ve a tu proyecto en https://supabase.com
   - Navega a **SQL Editor**

2. **Ejecuta el script**
   - Copia y pega el contenido del archivo `supabase_surgical_procedures_schema.sql`
   - Haz clic en **Run** o presiona `Ctrl+Enter` (Windows/Linux) o `Cmd+Enter` (Mac)

3. **Verifica que se ejecutó correctamente**
   - Deberías ver el mensaje: "Success. No rows returned"
   - Verifica en **Table Editor** que existe la tabla `surgical_procedures`

---

## ✅ Paso 2: Verificar la Implementación

1. **Recarga la aplicación**
   - Recarga completamente la página (Ctrl+Shift+R o Cmd+Shift+R)

2. **Abre un expediente de paciente**
   - Ve a **Pacientes**
   - Haz clic en **Ver Expediente** de cualquier paciente

3. **Navega al módulo**
   - En el menú de navegación del expediente, haz clic en **"Procedimientos Quirúrgicos"**
   - Deberías ver un botón **"Registrar Procedimiento Quirúrgico"**

4. **Prueba registrar un procedimiento**
   - Haz clic en **"Registrar Procedimiento Quirúrgico"**
   - Completa el formulario:
     - **Nombre del Procedimiento**: Ej: Ovariohisterectomía, Castración
     - **Tipo**: Selecciona (Electivo, Emergencia, Diagnóstico, Terapéutico)
     - **Fecha y Hora**: Selecciona fecha y hora del procedimiento
     - **Duración**: Tiempo en minutos
     - **Protocolo Anestésico**: Describe el protocolo utilizado
     - **Hallazgos Quirúrgicos**: Describe lo encontrado durante la cirugía
     - **Equipo Quirúrgico**: Selecciona cirujano, asistente, anestesiólogo
   - Haz clic en **"Guardar Procedimiento"**

5. **Verifica el historial**
   - Después de guardar, deberías ver el procedimiento en el historial
   - Los procedimientos se ordenan por fecha (más recientes primero)

---

## 🔧 Características del Módulo

### Tipos de Procedimiento:
- ✅ **Electivo** - Procedimiento programado
- ✅ **Emergencia** - Procedimiento de emergencia
- ✅ **Diagnóstico** - Procedimiento diagnóstico
- ✅ **Terapéutico** - Procedimiento terapéutico
- ✅ **Otro** - Otros tipos de procedimientos

### Secciones del Formulario:

#### 1. Información Básica:
- Nombre del procedimiento (requerido)
- Tipo de procedimiento (requerido)
- Fecha y hora
- Duración en minutos

#### 2. Protocolo Anestésico:
- Protocolo anestésico completo
- Medicación pre-anestésica
- Agente de inducción
- Agente de mantenimiento
- Duración de la anestesia

#### 3. Monitoreo:
- Notas sobre monitoreo durante la cirugía (FC, FR, temperatura, presión, etc.)

#### 4. Hallazgos y Complicaciones:
- Hallazgos quirúrgicos
- Complicaciones (si las hubo)
- Pérdida de sangre estimada

#### 5. Manejo Postoperatorio:
- Medicación postoperatoria
- Instrucciones postoperatorias para el propietario
- Tiempo de recuperación

#### 6. Equipo Quirúrgico:
- Cirujano principal (requerido)
- Cédula profesional del cirujano
- Asistente quirúrgico (opcional)
- Anestesiólogo (opcional)
- Consentimiento informado firmado (checkbox)

#### 7. Seguimiento:
- Fecha de seguimiento postoperatorio
- Notas adicionales

---

## 🐛 Solución de Problemas

### Error: "Could not find the table 'surgical_procedures'"
**Solución:**
1. Verifica que ejecutaste el script SQL correctamente
2. Verifica en Supabase Table Editor que la tabla existe
3. Recarga completamente la aplicación (Ctrl+Shift+R)

### Los procedimientos no se muestran después de guardar
**Solución:**
1. Verifica la consola del navegador (F12) para ver errores
2. Verifica que el `patient_id` es correcto
3. Verifica que las políticas RLS permiten acceso público (para desarrollo)

### El formulario no se guarda
**Solución:**
1. Verifica que completaste los campos requeridos (marcados con *)
2. Verifica la consola del navegador para ver errores específicos
3. Verifica que las políticas RLS permiten INSERT

---

## 📊 Estructura de la Base de Datos

La tabla `surgical_procedures` incluye:
- **Información del procedimiento**: nombre, tipo, fecha, hora, duración
- **Protocolo anestésico**: completo con agentes y medicación
- **Monitoreo**: datos de monitoreo durante la cirugía (JSONB para flexibilidad)
- **Hallazgos y complicaciones**: descripción detallada
- **Manejo postoperatorio**: medicación e instrucciones
- **Equipo quirúrgico**: cirujano, asistente, anestesiólogo
- **Consentimiento**: verificación de consentimiento informado
- **Seguimiento**: fecha y notas de seguimiento
- **Metadatos**: estado, notas, fechas de creación/actualización

---

## 🚀 Próximos Pasos (Opcional)

1. **Adjuntos de archivos**: Implementar subida de fotos/videos del procedimiento
2. **Templates**: Crear plantillas para procedimientos comunes
3. **Alertas de seguimiento**: Notificar cuando llegue la fecha de seguimiento
4. **Reportes**: Generar reportes de procedimientos por período
5. **Integración con consentimientos**: Vincular con módulo de consentimientos informados

---

## ✅ Verificación Final

- [ ] Script SQL ejecutado sin errores
- [ ] Tabla `surgical_procedures` visible en Supabase Table Editor
- [ ] Botón "Procedimientos Quirúrgicos" visible en el menú del expediente
- [ ] Formulario de registro funciona correctamente
- [ ] Los procedimientos se guardan y muestran en el historial
- [ ] Los procedimientos se ordenan por fecha (más recientes primero)

---

¡Listo! El módulo de Procedimientos Quirúrgicos está completamente implementado y funcional. 🎉
