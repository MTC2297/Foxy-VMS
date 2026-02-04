# 🔧 Instrucciones para crear la tabla de Servicios en Supabase

## ⚠️ PROBLEMA: "Could not find the table 'public.services'"
Este error indica que la tabla `services` no existe en tu base de datos de Supabase. Sigue estos pasos para crearla.

---

## 📋 PASO 1: Verificar si la tabla existe

1. **Abre Supabase Dashboard:**
   - Ve a https://supabase.com
   - Inicia sesión y selecciona tu proyecto

2. **Abre el SQL Editor:**
   - En el menú lateral izquierdo, haz clic en **"SQL Editor"**

3. **Copia y pega este script de verificación:**

```sql
SELECT 
    table_schema,
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'services'
ORDER BY ordinal_position;
```

4. **Ejecuta el script** (botón "Run" o `Ctrl+Enter`)

   - **Si ves resultados:** La tabla existe, pero puede haber un problema de permisos o caché. Ve al PASO 3.
   - **Si NO ves resultados:** La tabla NO existe. Ve al PASO 2.

---

## 🛠️ PASO 2: Crear la tabla

1. **En el SQL Editor de Supabase**, abre el archivo `crear_tabla_services.sql` que está en la raíz de tu proyecto, O copia y pega este script completo:

```sql
-- Crear la tabla de servicios
CREATE TABLE IF NOT EXISTS public.services (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  duration INTEGER,
  status TEXT DEFAULT 'Activo',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Habilitar Row Level Security
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- Eliminar política existente si existe
DROP POLICY IF EXISTS "Permitir todo a usuarios anonimos" ON public.services;

-- Crear política de acceso
CREATE POLICY "Permitir todo a usuarios anonimos" 
ON public.services 
FOR ALL 
USING (true) 
WITH CHECK (true);

-- Insertar servicios de ejemplo
INSERT INTO public.services (name, description, category, price, duration, status) 
VALUES
  ('Consulta General', 'Consulta veterinaria general para evaluación de salud', 'Consulta', 50.00, 30, 'Activo'),
  ('Vacunación', 'Aplicación de vacunas según esquema de vacunación', 'Vacunación', 45.00, 15, 'Activo'),
  ('Cirugía de Esterilización', 'Procedimiento quirúrgico para esterilización', 'Cirugía', 280.00, 120, 'Activo'),
  ('Desparasitación', 'Tratamiento antiparasitario interno y externo', 'Tratamiento', 35.00, 20, 'Activo'),
  ('Limpieza Dental', 'Limpieza profesional de dientes y encías', 'Odontología', 150.00, 60, 'Activo'),
  ('Radiografía', 'Estudio radiológico para diagnóstico', 'Diagnóstico', 80.00, 30, 'Activo'),
  ('Análisis de Sangre', 'Análisis completo de sangre y bioquímica', 'Laboratorio', 120.00, 15, 'Activo'),
  ('Consulta de Urgencia', 'Consulta veterinaria de emergencia', 'Urgencia', 100.00, 45, 'Activo')
ON CONFLICT DO NOTHING;

-- Verificar que se creó correctamente
SELECT * FROM public.services LIMIT 10;
```

2. **Ejecuta el script completo** (botón "Run" o `Ctrl+Enter`)

3. **Verifica el resultado:**
   - Deberías ver un mensaje de éxito
   - Al final, deberías ver 8 filas con los servicios de ejemplo

---

## ✅ PASO 3: Verificar en Table Editor

1. **Ve a "Table Editor"** en el menú lateral de Supabase
2. **Busca la tabla `services`** en la lista
3. **Haz clic en ella** para ver los datos

---

## 🔄 PASO 4: Refrescar la aplicación

1. **Cierra completamente tu navegador** o cierra la pestaña de la aplicación
2. **Abre la aplicación nuevamente** en `http://localhost:5173` (o el puerto que uses)
3. **Intenta crear un nuevo servicio** nuevamente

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

---

## ✉️ ¿Aún tienes problemas?

Si después de seguir estos pasos sigues teniendo el error:
1. Verifica que el SQL se ejecutó sin errores en Supabase
2. Comprueba que puedes ver la tabla en el Table Editor
3. Verifica que tus variables de entorno están correctas
4. Reinicia completamente el servidor de desarrollo
