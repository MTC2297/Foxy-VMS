# 📋 Instrucciones: Mejoras al Módulo SOAP

## 🎯 Objetivo
Expandir el módulo SOAP (Subjetivo, Objetivo, Análisis, Plan) con campos estructurados para:
- **Anamnesis estructurada**: Inicio de signos, evolución, síntomas, alimentación, hábitos, ambiente, viajes
- **Examen Físico completo**: Signos vitales expandidos (frecuencia respiratoria, mucosas, TLLC, palpación, etc.)
- **Diagnóstico estructurado**: Diagnóstico presuntivo, diferencial y definitivo

---

## 📝 Paso 1: Ejecutar el Script SQL

1. **Abre Supabase Dashboard**
   - Ve a tu proyecto en https://supabase.com
   - Navega a **SQL Editor**

2. **Ejecuta el script**
   - Copia y pega el contenido del archivo `supabase_clinical_notes_enhanced_schema.sql`
   - Haz clic en **Run** o presiona `Ctrl+Enter` (Windows/Linux) o `Cmd+Enter` (Mac)

3. **Verifica que se ejecutó correctamente**
   - Deberías ver el mensaje: "Success. No rows returned"
   - Verifica en **Table Editor** → `clinical_notes` que existen las columnas:
     - `anamnesis` (JSONB)
     - `diagnosis` (JSONB)
     - `vitals` (JSONB) - ya existía

---

## ✅ Paso 2: Verificar la Implementación

1. **Recarga la aplicación**
   - Recarga completamente la página (Ctrl+Shift+R o Cmd+Shift+R)

2. **Abre un expediente de paciente**
   - Ve a **Pacientes**
   - Haz clic en **Ver Expediente** de cualquier paciente

3. **Navega al módulo SOAP**
   - En el menú de navegación del expediente, haz clic en **"Historial"**
   - Luego haz clic en **"Iniciar Historial Clínico"** o en la pestaña **"Historial"**
   - Deberías ver el formulario **"Nueva Evaluación (SOAP)"**

4. **Prueba los nuevos campos estructurados**

   ### Sección S - Subjetivo (Anamnesis):
   - Verás campos estructurados para:
     - Inicio de Signos
     - Evolución
     - Alimentación
     - Consumo de Agua
     - Ejercicio
     - Conducta
     - Ambiente (Interior/Exterior/Ambos)
     - Antecedentes de Viaje
   - También hay un campo de texto libre para anamnesis completa

   ### Sección O - Objetivo (Examen Físico):
   - Verás campos estructurados para:
     - Peso (kg)
     - Temperatura (°C)
     - Frecuencia Cardíaca (lpm)
     - **Frecuencia Respiratoria (rpm)** ← NUEVO
     - **Mucosas** ← NUEVO
     - **Tiempo de Llenado Capilar (TLLC)** ← NUEVO
     - **Palpación Abdominal** ← NUEVO
     - **Exploración Cardiopulmonar** ← NUEVO
     - **Piel y Pelaje** ← NUEVO
     - **Ganglios Linfáticos** ← NUEVO
     - **Dolor y Movilidad** ← NUEVO
   - También hay un campo de texto libre para examen físico completo

   ### Sección A - Análisis (Diagnóstico):
   - Verás campos estructurados para:
     - **Diagnóstico Presuntivo** ← NUEVO
     - **Diagnóstico Diferencial** ← NUEVO
     - **Diagnóstico Definitivo** ← NUEVO
   - También hay un campo de texto libre para análisis completo

5. **Guarda una nota SOAP de prueba**
   - Completa algunos campos estructurados (opcionales)
   - Completa los campos de texto libre (requeridos)
   - Haz clic en **"Guardar Nota SOAP"**
   - Verifica que se guardó correctamente en el historial

---

## 🔧 Características del Módulo Mejorado

### Anamnesis Estructurada:
- ✅ **Inicio de Signos**: Cuándo comenzaron los síntomas
- ✅ **Evolución**: Cómo ha evolucionado el problema
- ✅ **Alimentación**: Tipo y cantidad de alimento
- ✅ **Consumo de Agua**: Normal/aumentado/disminuido
- ✅ **Ejercicio**: Nivel de actividad física
- ✅ **Conducta**: Cambios en comportamiento
- ✅ **Ambiente**: Interior/Exterior/Ambos
- ✅ **Antecedentes de Viaje**: Viajes recientes
- ✅ Campo de texto libre para anamnesis completa

### Examen Físico Completo:
- ✅ **Signos Vitales Básicos**: Peso, Temperatura, Frecuencia Cardíaca
- ✅ **Frecuencia Respiratoria**: RPM (respiraciones por minuto)
- ✅ **Mucosas**: Color y humedad
- ✅ **Tiempo de Llenado Capilar (TLLC)**: Segundos
- ✅ **Palpación Abdominal**: Hallazgos
- ✅ **Exploración Cardiopulmonar**: Auscultación
- ✅ **Piel y Pelaje**: Estado
- ✅ **Ganglios Linfáticos**: Estado
- ✅ **Dolor y Movilidad**: Presencia de dolor, movilidad
- ✅ Campo de texto libre para examen físico completo

### Diagnóstico Estructurado:
- ✅ **Diagnóstico Presuntivo**: Diagnóstico inicial basado en signos y síntomas
- ✅ **Diagnóstico Diferencial**: Lista de diagnósticos posibles a considerar
- ✅ **Diagnóstico Definitivo**: Diagnóstico confirmado (si aplica)
- ✅ Campo de texto libre para análisis completo

---

## 🐛 Solución de Problemas

### Error: "column 'anamnesis' does not exist" o "column 'diagnosis' does not exist"
**Solución:**
1. Verifica que ejecutaste el script SQL `supabase_clinical_notes_enhanced_schema.sql`
2. Verifica en Supabase Table Editor → `clinical_notes` que existen las columnas `anamnesis` y `diagnosis`
3. Recarga completamente la aplicación (Ctrl+Shift+R)

### Los campos estructurados no aparecen en el formulario
**Solución:**
1. Verifica que recargaste completamente la aplicación
2. Verifica la consola del navegador para ver errores de JavaScript
3. Asegúrate de estar en la pestaña correcta del expediente ("Historial" → "Historial")

### Los datos estructurados no se guardan
**Solución:**
1. Verifica que completaste al menos los campos de texto libre (requeridos)
2. Los campos estructurados son opcionales, pero se guardarán si los completas
3. Verifica la consola del navegador para ver errores específicos
4. Verifica que las políticas RLS permiten INSERT y UPDATE

---

## 📊 Estructura de Datos

Los datos estructurados se almacenan en campos JSONB:

### `vitals` (JSONB):
```json
{
  "weight": "5.2",
  "temp": "38.5",
  "heart_rate": "120",
  "respiratory_rate": "30",
  "mucous_membranes": "rosadas húmedas",
  "capillary_refill_time": "<2 seg",
  "abdominal_palpation": "sin dolor",
  "cardiopulmonary_exam": "normal",
  "skin_coat": "buen estado",
  "lymph_nodes": "no aumentados",
  "pain_mobility": "sin dolor, movilidad normal"
}
```

### `anamnesis` (JSONB):
```json
{
  "symptom_onset": "Hace 2 días",
  "symptom_evolution": "Empeorando",
  "current_symptoms": "Vómito, diarrea",
  "feeding": "Alimento comercial, 2 veces al día",
  "water_intake": "Normal",
  "exercise": "Moderado",
  "behavior": "Letárgico",
  "environment": "indoor",
  "travel_history": "Ninguno"
}
```

### `diagnosis` (JSONB):
```json
{
  "presumptive_diagnosis": "Gastroenteritis aguda",
  "differential_diagnosis": "Gastroenteritis, pancreatitis, cuerpo extraño",
  "definitive_diagnosis": "Gastroenteritis aguda (confirmado por análisis)"
}
```

---

## 🚀 Ventajas de los Campos Estructurados

1. **Búsqueda y Filtrado**: Los datos estructurados permiten búsquedas más eficientes
2. **Reportes**: Facilita la generación de reportes y estadísticas
3. **Consistencia**: Ayuda a mantener consistencia en los registros
4. **Flexibilidad**: Los campos JSONB permiten agregar nuevos campos sin modificar el esquema
5. **Compatibilidad**: Los registros existentes siguen funcionando (campos opcionales)

---

## ✅ Verificación Final

- [ ] Script SQL ejecutado sin errores
- [ ] Columnas `anamnesis` y `diagnosis` visibles en Supabase Table Editor
- [ ] Campos estructurados visibles en el formulario SOAP
- [ ] Campos de anamnesis funcionan correctamente
- [ ] Campos de examen físico funcionan correctamente
- [ ] Campos de diagnóstico funcionan correctamente
- [ ] Los datos se guardan correctamente en la base de datos
- [ ] Los registros antiguos siguen funcionando (compatibilidad hacia atrás)

---

¡Listo! El módulo SOAP ahora incluye campos estructurados completos para anamnesis, examen físico y diagnóstico. 🎉
