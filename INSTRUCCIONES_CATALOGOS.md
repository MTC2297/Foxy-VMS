# Instrucciones para Implementar Catálogos de Vacunas y Medicamentos

## 📋 Descripción

Se han creado catálogos de vacunas y medicamentos veterinarios para facilitar el registro rápido y preciso. Estos catálogos permiten:

- **Búsqueda rápida** con autocompletado
- **Auto-completar información** relacionada (tipo de vacuna, principio activo, etc.)
- **Agregar nuevos elementos** si no existen en el catálogo
- **Mantener registros consistentes** y precisos

## 🗄️ Archivos SQL Creados

1. **`supabase_vaccines_catalog_schema.sql`** - Catálogo de vacunas veterinarias
2. **`supabase_medications_catalog_schema.sql`** - Catálogo de medicamentos veterinarios

## 📝 Pasos para Implementar

### Paso 1: Ejecutar Scripts SQL en Supabase

1. Abre tu proyecto en [Supabase Dashboard](https://app.supabase.com)
2. Ve a **SQL Editor**
3. Ejecuta primero `supabase_vaccines_catalog_schema.sql`:
   - Copia el contenido completo del archivo
   - Pégalo en el editor SQL
   - Haz clic en **Run** o presiona `Ctrl+Enter` (Windows/Linux) o `Cmd+Enter` (Mac)
   - Verifica que no haya errores

4. Ejecuta luego `supabase_medications_catalog_schema.sql`:
   - Repite el mismo proceso
   - Verifica que no haya errores

### Paso 2: Verificar las Tablas

1. En Supabase Dashboard, ve a **Table Editor**
2. Deberías ver dos nuevas tablas:
   - `vaccines_catalog`
   - `medications_catalog`
3. Verifica que tengan datos iniciales (deberían tener registros pre-cargados)

### Paso 3: Probar en la Aplicación

1. Abre la aplicación y ve al módulo de **Pacientes**
2. Abre el expediente de cualquier paciente
3. Ve a la pestaña **Vacunas y Desparasitación**
4. Haz clic en **Registrar Vacuna** o **Registrar Desparasitación**
5. En el campo **Nombre de la Vacuna** o **Nombre del Producto**, deberías poder:
   - Escribir para buscar
   - Ver sugerencias con información adicional (tipo, especie, principio activo)
   - Seleccionar una opción del catálogo
   - O escribir un valor personalizado si no existe

## ✨ Características Implementadas

### Catálogo de Vacunas
- ✅ Búsqueda por nombre de vacuna
- ✅ Auto-completado de tipo de vacuna
- ✅ Información de especies indicadas
- ✅ Vía de administración sugerida
- ✅ Dosis típica sugerida
- ✅ Marcas comerciales comunes

### Catálogo de Medicamentos
- ✅ Búsqueda por nombre comercial
- ✅ Auto-completado de principio activo
- ✅ Información de forma farmacéutica
- ✅ Dosis típica sugerida
- ✅ Vía de administración sugerida
- ✅ Indicaciones comunes

## 🔧 Mantenimiento de los Catálogos

### Agregar Nuevas Vacunas

Puedes agregar nuevas vacunas directamente desde Supabase o ejecutando SQL:

```sql
INSERT INTO public.vaccines_catalog (
    name, 
    vaccine_type, 
    species, 
    description, 
    common_brands, 
    administration_route, 
    typical_dose, 
    frequency_days
) VALUES (
    'Nombre de la Vacuna',
    'Tipo (Polivalente/Monovalente)',
    ARRAY['Perro', 'Gato'], -- Especies
    'Descripción breve',
    ARRAY['Marca 1', 'Marca 2'], -- Marcas comerciales
    'Subcutánea', -- Vía común
    '1ml', -- Dosis típica
    21 -- Días entre dosis
);
```

### Agregar Nuevos Medicamentos

```sql
INSERT INTO public.medications_catalog (
    name,
    active_ingredient,
    active_ingredients,
    species,
    description,
    common_brands,
    form,
    typical_dose,
    administration_route,
    indications
) VALUES (
    'Nombre Comercial',
    'Principio Activo Principal',
    ARRAY['Principio 1', 'Principio 2'], -- Para combinaciones
    ARRAY['Perro', 'Gato'],
    'Descripción breve',
    ARRAY['Marca 1', 'Marca 2'],
    'Tableta', -- Forma farmacéutica
    '10mg/kg cada 12h', -- Dosis típica
    'Oral', -- Vía común
    ARRAY['Indicación 1', 'Indicación 2']
);
```

### Desactivar Elementos

Si un producto ya no está disponible o es obsoleto:

```sql
UPDATE public.vaccines_catalog 
SET is_active = false 
WHERE name = 'Nombre de la Vacuna';

UPDATE public.medications_catalog 
SET is_active = false 
WHERE name = 'Nombre del Medicamento';
```

## 📊 Datos Iniciales Incluidos

### Vacunas Pre-cargadas:
- **Perros**: DHPP, Rabia, Bordetella, Leishmania, Lyme
- **Gatos**: Triple Felina, Leucemia Felina, Rabia Felina, PIF
- **Aves**: Newcastle, Bronquitis Infecciosa
- **Conejos**: Mixomatosis, RHD

### Medicamentos Pre-cargados:
- **Antibióticos**: Amoxicilina, Cefalexina, Enrofloxacina, Metronidazol
- **Antiparasitarios**: Fenbendazol, Praziquantel, Ivermectina, Milbemicina
- **Antiinflamatorios**: Meloxicam, Carprofeno, Prednisolona
- **Analgésicos**: Tramadol, Buprenorfina
- **Antihistamínicos**: Cetirizina, Diphenhidramina
- **Combinados**: Drontal Plus, Milbemax

## 🎯 Uso en la Aplicación

### Al Registrar una Vacuna:
1. Haz clic en el campo **Nombre de la Vacuna**
2. Escribe para buscar (ej: "triple")
3. Selecciona una opción del catálogo
4. El sistema auto-completará:
   - Tipo de vacuna
   - Vía de administración sugerida
5. Completa los demás campos (lote, fecha, etc.)

### Al Registrar una Desparasitación:
1. Haz clic en el campo **Nombre del Producto**
2. Escribe para buscar (ej: "drontal")
3. Selecciona una opción del catálogo
4. El sistema auto-completará:
   - Principio activo
   - Vía de administración sugerida
   - Dosis típica
5. Completa los demás campos (lote, fecha, peso, etc.)

### Valor Personalizado:
Si el producto no está en el catálogo:
- Simplemente escribe el nombre completo
- El sistema lo aceptará como valor personalizado
- Puedes agregarlo al catálogo después si es necesario

## ⚠️ Notas Importantes

- Los catálogos se cargan automáticamente al abrir un expediente
- Los datos iniciales son comunes en veterinaria, pero puedes personalizarlos
- Los catálogos están diseñados para crecer con el uso
- Los elementos desactivados (`is_active = false`) no aparecen en las búsquedas

## 🔄 Actualizaciones Futuras

Posibles mejoras:
- Interfaz para agregar/editar catálogos desde la aplicación
- Sincronización con bases de datos externas
- Historial de uso de cada vacuna/medicamento
- Alertas de interacciones medicamentosas
