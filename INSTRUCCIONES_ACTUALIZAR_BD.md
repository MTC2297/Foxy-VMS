# 📋 Instrucciones para Actualizar la Base de Datos

## ⚠️ IMPORTANTE: Ejecutar estos comandos SQL en Supabase

Para que las funcionalidades de stock mínimo y costo funcionen correctamente, necesitas ejecutar estos comandos SQL en tu base de datos Supabase.

### Pasos:

1. **Abre tu proyecto en Supabase Dashboard**
   - Ve a https://supabase.com
   - Inicia sesión y selecciona tu proyecto

2. **Ve al SQL Editor**
   - En el menú lateral, haz clic en "SQL Editor"
   - O ve directamente a: `https://supabase.com/dashboard/project/[TU_PROJECT_ID]/sql`

3. **Copia y pega este código SQL:**

```sql
-- Agregar columna de stock mínimo para alertas
ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS min_stock INTEGER DEFAULT 10;

-- Agregar columna de costo unitario
ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS cost DECIMAL(10,2) DEFAULT 0.00;
```

4. **Ejecuta el script**
   - Haz clic en el botón "Run" o presiona `Ctrl+Enter` (o `Cmd+Enter` en Mac)

5. **Verifica que se ejecutó correctamente**
   - Deberías ver un mensaje de éxito
   - Las columnas ahora están disponibles

### Después de ejecutar el SQL:

Una vez que hayas ejecutado el script, **descomenta las líneas en `AddProductModal.jsx`** (líneas 47-48) para activar el guardado de `cost` y `min_stock`.

Busca estas líneas en el archivo:
```javascript
// Descomentar estas líneas después de ejecutar el script SQL:
// dataToSave.cost = parseFloat(formData.cost) || 0.00;
// dataToSave.min_stock = parseInt(formData.min_stock) || 10;
```

Y cámbialas a:
```javascript
dataToSave.cost = parseFloat(formData.cost) || 0.00;
dataToSave.min_stock = parseInt(formData.min_stock) || 10;
```

### Verificación:

Después de ejecutar el SQL y descomentar las líneas, prueba:
1. Agregar un nuevo producto con costo y stock mínimo
2. Verificar que se guarda correctamente
3. Ver las alertas de stock bajo en el módulo de inventario

---

**Nota:** Si tienes problemas ejecutando el SQL, puedes contactarme y te ayudo a resolverlo.
