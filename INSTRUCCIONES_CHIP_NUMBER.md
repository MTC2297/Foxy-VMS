# 🔧 Instrucciones para agregar campo chip_number a la tabla patients

## ⚠️ PROBLEMA: "Could not find the 'chip_number' column"
Este error indica que la columna `chip_number` no existe en tu tabla `patients`. Sigue estos pasos para agregarla.

---

## 📋 PASO 1: Abrir SQL Editor en Supabase

1. **Abre Supabase Dashboard:**
   - Ve a https://supabase.com
   - Inicia sesión y selecciona tu proyecto

2. **Abre el SQL Editor:**
   - En el menú lateral izquierdo, haz clic en **"SQL Editor"**
   - O ve directamente a: `https://supabase.com/dashboard/project/[TU_PROJECT_ID]/sql`

---

## 🛠️ PASO 2: Ejecutar el script

**Copia y pega este script completo en el SQL Editor:**

```sql
-- =========================================================
-- FOXY VMS - Agregar campo chip_number a tabla patients
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- Agregar columna chip_number (número de chip rastreador) a la tabla patients
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS chip_number TEXT;

-- Crear índice para búsquedas rápidas por chip
CREATE INDEX IF NOT EXISTS idx_patients_chip_number ON public.patients(chip_number)
  WHERE chip_number IS NOT NULL;

-- Comentario en la columna para documentación
COMMENT ON COLUMN public.patients.chip_number IS 'Número de chip rastreador de la mascota (opcional)';
```

3. **Ejecuta el script completo** (botón "Run" o `Ctrl+Enter` / `Cmd+Enter`)

4. **Verifica el resultado:**
   - Deberías ver un mensaje de éxito
   - La columna `chip_number` ahora está disponible en la tabla `patients`

---

## ✅ PASO 3: Verificar en Table Editor

1. **Ve a "Table Editor"** en el menú lateral de Supabase
2. **Busca la tabla `patients`** en la lista
3. **Haz clic en ella** y verifica que la columna `chip_number` aparece en la lista de columnas

---

## 🔄 PASO 4: Refrescar la aplicación

1. **Refresca el caché del navegador:** `Ctrl+Shift+R` (Windows/Linux) o `Cmd+Shift+R` (Mac)
2. **O reinicia el servidor de desarrollo:**
   ```bash
   # Detén el servidor (Ctrl+C) y vuelve a ejecutar:
   npm run dev
   ```
3. **Intenta crear un nuevo paciente** nuevamente

---

## 📝 Notas importantes

- El campo `chip_number` es **OPCIONAL** (no tiene `NOT NULL`), por lo que puedes guardar pacientes sin chip
- El script usa `ADD COLUMN IF NOT EXISTS` para evitar errores si la columna ya existe
- El índice solo se crea para valores no nulos, optimizando las búsquedas
- Los pacientes existentes tendrán `chip_number = NULL` por defecto

---

## ✉️ ¿Aún tienes problemas?

Si después de seguir estos pasos sigues teniendo el error:
1. Verifica que el SQL se ejecutó sin errores en Supabase
2. Comprueba que puedes ver la columna en el Table Editor
3. Verifica que tus variables de entorno están correctas
4. Reinicia completamente el servidor de desarrollo
