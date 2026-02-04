# 🔧 Solución Permanente para Número de Expediente Médico

## ⚠️ PROBLEMA RESUELTO

Este script corrige el error `invalid input syntax for type integer: "000-"` que ocurría al crear nuevos pacientes.

## 📋 PASO 1: Abrir SQL Editor en Supabase

1. **Abre Supabase Dashboard:**
   - Ve a https://supabase.com
   - Inicia sesión y selecciona tu proyecto

2. **Abre el SQL Editor:**
   - En el menú lateral izquierdo, haz clic en **"SQL Editor"**
   - O ve directamente a: `https://supabase.com/dashboard/project/[TU_PROJECT_ID]/sql`

---

## 🛠️ PASO 2: Ejecutar el Script de Corrección

**Archivo:** `supabase_fix_medical_record_trigger.sql`

1. **Abre el archivo** `supabase_fix_medical_record_trigger.sql` en tu editor
2. **Copia todo el contenido** del archivo
3. **Pega el contenido** en el SQL Editor de Supabase
4. **Ejecuta el script completo** (botón "Run" o `Ctrl+Enter` / `Cmd+Enter`)

### ⚠️ IMPORTANTE:
- Este script es **seguro** y no elimina datos
- Solo limpia números de expediente con formato incorrecto y los regenera
- Regenera números de expediente para pacientes que no lo tengan
- Mejora el trigger para prevenir errores futuros

---

## ✅ PASO 3: Verificar el Resultado

Después de ejecutar el script, deberías ver:

1. **Mensajes de éxito** indicando:
   - Registros limpiados (si había alguno con formato incorrecto)
   - Números de expediente asignados
   - Trigger creado correctamente

2. **Verificar en Table Editor:**
   - Ve a "Table Editor" → tabla `patients`
   - Verifica que todos los pacientes tengan un número de expediente con formato: `EXP-[1-7]-0000-####`
   - Ejemplo: `EXP-1-0000-0001`, `EXP-2-0000-0001`, etc.

---

## 🔍 Qué Hace Este Script

### 1. **Limpieza de Datos**
- Identifica y limpia números de expediente con formato incorrecto
- Los registros afectados tendrán su número regenerado automáticamente

### 2. **Función Auxiliar Segura**
- Crea `extract_sequence_number()` que extrae el número secuencial de forma segura
- Maneja errores y validaciones antes de convertir a INTEGER

### 3. **Trigger Mejorado**
- Versión mejorada de `generate_medical_record_number()`
- Maneja mejor los casos edge (provincia NULL, formato incorrecto, etc.)
- Incluye manejo de excepciones para prevenir bloqueos

### 4. **Regeneración Automática**
- Regenera números de expediente para pacientes que no lo tengan
- Mantiene la secuencia correcta por provincia

### 5. **Verificación de Integridad**
- Verifica que todos los números de expediente tengan formato correcto
- Reporta cualquier problema encontrado

---

## 🎯 Formato del Número de Expediente

El formato es: **`EXP-[PROVINCIA]-0000-[SECUENCIA]`**

- **EXP**: Prefijo fijo
- **[PROVINCIA]**: 1-7 (1=San José, 2=Alajuela, 3=Cartago, 4=Heredia, 5=Guanacaste, 6=Puntarenas, 7=Limón)
- **0000**: Bloque fijo (reservado para futuras expansiones)
- **[SECUENCIA]**: 4 dígitos (0001-9999)

**Ejemplos:**
- `EXP-1-0000-0001` (San José, paciente #1)
- `EXP-2-0000-0001` (Alajuela, paciente #1)
- `EXP-1-0000-0002` (San José, paciente #2)

### ⚠️ IMPORTANTE: Número de Expediente Único Globalmente

**El número de expediente es ÚNICO GLOBALMENTE por provincia.**

Esto significa que:
- El número de expediente es un **ID único para toda la vida de la mascota**
- Comienza con un número del 1 al 7 ligado a la provincia de residencia del propietario
- **NO pueden existir 2 mascotas con el mismo número de expediente en la misma provincia**
- Si **Veterinaria A** tiene `EXP-1-0000-0001`, entonces **Veterinaria B** NO puede tener `EXP-1-0000-0001`
- La secuencia es **global por provincia**, no por veterinaria

**Ejemplo:**
- Primera mascota en San José (provincia 1) → `EXP-1-0000-0001` (sin importar qué veterinaria)
- Segunda mascota en San José → `EXP-1-0000-0002` (sin importar qué veterinaria)
- Primera mascota en Alajuela (provincia 2) → `EXP-2-0000-0001` (sin importar qué veterinaria)

**Ventajas:**
- Identificación única permanente para cada mascota
- No hay duplicados entre veterinarias
- El formato es consistente y fácil de leer
- La secuencia se mantiene correctamente por provincia a nivel global

---

## 🔄 PASO 4: Probar en la Aplicación

1. **Refresca el caché del navegador:** `Ctrl+Shift+R` (Windows/Linux) o `Cmd+Shift+R` (Mac)

2. **Intenta crear un nuevo paciente:**
   - El número de expediente se generará automáticamente
   - No deberías ver el error `invalid input syntax for type integer`

3. **Verifica que el número de expediente se genere correctamente**

---

## 🐛 Si Aún Hay Problemas

Si después de ejecutar el script sigues teniendo problemas:

1. **Revisa los mensajes del script:**
   - Busca mensajes de WARNING o ERROR en la salida del SQL Editor
   - Estos indicarán qué registros tienen problemas

2. **Verifica manualmente:**
   ```sql
   -- Ver pacientes sin número de expediente
   SELECT id, name, owner_id, medical_record_number
   FROM public.patients
   WHERE medical_record_number IS NULL OR medical_record_number = '';
   
   -- Ver pacientes con formato incorrecto
   SELECT id, name, medical_record_number
   FROM public.patients
   WHERE medical_record_number IS NOT NULL
     AND medical_record_number !~ '^EXP-[1-7]-0000-\d{4}$';
   ```

3. **Verifica que el trigger existe:**
   ```sql
   SELECT trigger_name, event_manipulation, event_object_table
   FROM information_schema.triggers
   WHERE trigger_name = 'trigger_generate_medical_record_number';
   ```

---

## ✅ Resultado Esperado

Después de ejecutar este script:

- ✅ Todos los pacientes tienen número de expediente válido
- ✅ El trigger funciona correctamente para nuevos pacientes
- ✅ No más errores `invalid input syntax for type integer`
- ✅ Los números de expediente siguen el formato correcto
- ✅ La secuencia se mantiene correctamente por provincia

---

## 📝 Notas Técnicas

- El script usa transacciones implícitas (DO blocks)
- Si hay un error, puedes ejecutar el script nuevamente de forma segura
- El script es idempotente (puede ejecutarse múltiples veces sin problemas)
- Los números de expediente se generan automáticamente al crear un paciente
- Si un paciente ya tiene un número válido, no se modifica
