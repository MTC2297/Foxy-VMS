# 🔧 Instrucciones para crear la tabla de Owners (Dueños) en Supabase

## ⚠️ PROBLEMA: "Could not find the table 'public.owners'"
Este error indica que la tabla `owners` no existe en tu base de datos de Supabase. Sigue estos pasos para crearla.

---

## 📋 PASO 1: Abrir SQL Editor en Supabase

1. **Abre Supabase Dashboard:**
   - Ve a https://supabase.com
   - Inicia sesión y selecciona tu proyecto

2. **Abre el SQL Editor:**
   - En el menú lateral izquierdo, haz clic en **"SQL Editor"**
   - O ve directamente a: `https://supabase.com/dashboard/project/[TU_PROJECT_ID]/sql`

---

## 🛠️ PASO 2: Ejecutar el script completo

**Copia y pega este script completo en el SQL Editor:**

```sql
-- =========================================================
-- FOXY VMS - Owners schema (Dueños / Clientes)
-- Ejecuta este script en Supabase SQL Editor
-- =========================================================

-- 1) Tabla de dueños
CREATE TABLE IF NOT EXISTS public.owners (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Evitar duplicados por nombre (MVP). Más adelante: normalizar por email/teléfono.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'owners_name_unique'
  ) THEN
    ALTER TABLE public.owners
      ADD CONSTRAINT owners_name_unique UNIQUE (name);
  END IF;
END $$;

-- 2) Agregar owner_id a patients (sin romper owner_name existente)
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS owner_id UUID;

-- 3) FK (si no existe)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
      AND tc.table_name = 'patients'
      AND tc.constraint_name = 'patients_owner_id_fkey'
  ) THEN
    ALTER TABLE public.patients
      ADD CONSTRAINT patients_owner_id_fkey
      FOREIGN KEY (owner_id) REFERENCES public.owners(id)
      ON DELETE RESTRICT;
  END IF;
END $$;

-- 4) RLS (modo desarrollo: permitir todo)
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.owners;
CREATE POLICY "Permitir todo a usuarios anonimos" ON public.owners
  FOR ALL USING (true) WITH CHECK (true);

-- 5) Migración: crear owners desde patients.owner_name (si no existen)
INSERT INTO public.owners (name)
SELECT DISTINCT TRIM(p.owner_name) AS name
FROM public.patients p
WHERE p.owner_name IS NOT NULL
  AND TRIM(p.owner_name) <> ''
ON CONFLICT (name) DO NOTHING;

-- 6) Migración: asignar patients.owner_id por match de nombre (si owner_id está vacío)
UPDATE public.patients p
SET owner_id = o.id
FROM public.owners o
WHERE p.owner_id IS NULL
  AND p.owner_name IS NOT NULL
  AND TRIM(p.owner_name) <> ''
  AND o.name = TRIM(p.owner_name);
```

3. **Ejecuta el script completo** (botón "Run" o `Ctrl+Enter` / `Cmd+Enter`)

4. **Verifica el resultado:**
   - Deberías ver mensajes de éxito
   - La tabla `owners` ahora está creada

---

## ✅ PASO 3: Verificar en Table Editor

1. **Ve a "Table Editor"** en el menú lateral de Supabase
2. **Busca la tabla `owners`** en la lista
3. **Haz clic en ella** para ver los datos (si hay migración, deberías ver los dueños existentes)

---

## 🔄 PASO 4: Refrescar la aplicación

1. **Cierra completamente tu navegador** o cierra la pestaña de la aplicación
2. **Abre la aplicación nuevamente** en `http://localhost:5173` (o el puerto que uses)
3. **Intenta crear un nuevo paciente** nuevamente

---

## 🐛 Solución de problemas

### Error: "relation already exists"
- La tabla ya existe. Ve al PASO 3 para verificar los datos.

### Error: "permission denied"
- Asegúrate de estar usando la cuenta de administrador del proyecto.
- Verifica que estés ejecutando el script en el SQL Editor, no en una función.

### La tabla existe pero sigue dando error
1. **Refresca el caché del navegador:** `Ctrl+Shift+R` (Windows/Linux) o `Cmd+Shift+R` (Mac)
2. **Verifica las variables de entorno:**
   - Asegúrate de que `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` estén correctas en tu archivo `.env`
3. **Reinicia el servidor de desarrollo:**
   ```bash
   # Detén el servidor (Ctrl+C) y vuelve a ejecutar:
   npm run dev
   ```

---

## 📝 Notas importantes

- El script usa `CREATE TABLE IF NOT EXISTS` para evitar errores si la tabla ya existe
- Los datos de ejemplo se insertan con `ON CONFLICT DO NOTHING` para evitar duplicados
- La tabla está en el esquema `public`, que es el esquema por defecto
- La política RLS permite acceso completo para desarrollo (en producción deberías ajustarla)
- El script también migra automáticamente los dueños existentes desde `patients.owner_name`

---

## ✉️ ¿Aún tienes problemas?

Si después de seguir estos pasos sigues teniendo el error:
1. Verifica que el SQL se ejecutó sin errores en Supabase
2. Comprueba que puedes ver la tabla en el Table Editor
3. Verifica que tus variables de entorno están correctas
4. Reinicia completamente el servidor de desarrollo
