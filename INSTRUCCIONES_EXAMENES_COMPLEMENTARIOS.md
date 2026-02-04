# 📋 Instrucciones: Módulo de Exámenes Complementarios

## 🎯 Objetivo
Implementar un módulo completo para registrar y gestionar exámenes complementarios realizados a los pacientes (hemograma, química sanguínea, radiografías, ultrasonidos, etc.).

---

## 📝 Paso 1: Ejecutar el Script SQL

1. **Abre Supabase Dashboard**
   - Ve a tu proyecto en https://supabase.com
   - Navega a **SQL Editor**

2. **Ejecuta el script**
   - Copia y pega el contenido del archivo `supabase_laboratory_tests_schema.sql`
   - Haz clic en **Run** o presiona `Ctrl+Enter` (Windows/Linux) o `Cmd+Enter` (Mac)

3. **Verifica que se ejecutó correctamente**
   - Deberías ver el mensaje: "Success. No rows returned"
   - Verifica en **Table Editor** que existe la tabla `laboratory_tests`

---

## ✅ Paso 2: Verificar la Implementación

1. **Recarga la aplicación**
   - Recarga completamente la página (Ctrl+Shift+R o Cmd+Shift+R)

2. **Abre un expediente de paciente**
   - Ve a **Pacientes**
   - Haz clic en **Ver Expediente** de cualquier paciente

3. **Navega al módulo**
   - En el menú de navegación del expediente, haz clic en **"Exámenes Complementarios"**
   - Deberías ver un botón **"Registrar Examen Complementario"**

4. **Prueba registrar un examen**
   - Haz clic en **"Registrar Examen Complementario"**
   - Completa el formulario:
     - **Tipo de Examen**: Selecciona un tipo (ej: Hemograma)
     - **Nombre del Examen**: Se auto-completa pero puedes editarlo
     - **Fecha del Examen**: Selecciona la fecha
     - **Resultados**: Ingresa los resultados del examen
     - **Interpretación**: Ingresa la interpretación del veterinario
   - Haz clic en **"Guardar Examen"**

5. **Verifica el historial**
   - Después de guardar, deberías ver el examen en el historial
   - Los exámenes se ordenan por fecha (más recientes primero)

---

## 🔧 Características del Módulo

### Tipos de Examen Disponibles:
- ✅ **Hemograma** - Análisis de células sanguíneas
- ✅ **Química Sanguínea** - Análisis bioquímico de sangre
- ✅ **Urinálisis** - Análisis de orina
- ✅ **Coproparasitoscópico** - Análisis de heces
- ✅ **Radiografía** - Estudios de imagen por rayos X
- ✅ **Ultrasonido** - Estudios ecográficos
- ✅ **Serología** - Análisis serológicos
- ✅ **Endoscopía** - Estudios endoscópicos
- ✅ **Otro** - Otros tipos de exámenes

### Campos del Formulario:
- **Tipo de Examen** (requerido)
- **Nombre del Examen** (requerido, se auto-completa según el tipo)
- **Fecha del Examen** (requerido)
- **Fecha de Solicitud** (opcional)
- **Motivo del Examen** (opcional)
- **Resultados** (opcional, texto libre)
- **Interpretación** (opcional, texto libre)
- **Laboratorio/Clínica** (opcional)
- **Contacto del Laboratorio** (opcional)
- **Realizado por** (opcional)
- **Veterinario Responsable** (opcional, con autocompletado de cédula)
- **Cédula Profesional** (opcional)
- **Notas Adicionales** (opcional)

---

## 🐛 Solución de Problemas

### Error: "Could not find the table 'laboratory_tests'"
**Solución:**
1. Verifica que ejecutaste el script SQL correctamente
2. Verifica en Supabase Table Editor que la tabla existe
3. Recarga completamente la aplicación (Ctrl+Shift+R)

### Los exámenes no se muestran después de guardar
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

La tabla `laboratory_tests` incluye:
- **Información del examen**: tipo, nombre, fechas, motivo
- **Resultados**: texto libre y JSONB estructurado (para futuras expansiones)
- **Información del laboratorio**: nombre, contacto, profesional que realizó
- **Información legal**: veterinario responsable, cédula profesional
- **Metadatos**: estado, notas, fechas de creación/actualización

---

## 🚀 Próximos Pasos (Opcional)

1. **Agregar adjuntos de archivos**: Implementar subida de imágenes/PDFs de resultados
2. **Templates por tipo**: Crear formularios específicos para cada tipo de examen
3. **Valores de referencia**: Agregar valores normales por especie para comparación
4. **Exportación**: Permitir exportar resultados en PDF
5. **Alertas**: Notificar cuando hay resultados anormales

---

## ✅ Verificación Final

- [ ] Script SQL ejecutado sin errores
- [ ] Tabla `laboratory_tests` visible en Supabase Table Editor
- [ ] Botón "Exámenes Complementarios" visible en el menú del expediente
- [ ] Formulario de registro funciona correctamente
- [ ] Los exámenes se guardan y muestran en el historial
- [ ] Los exámenes se ordenan por fecha (más recientes primero)

---

¡Listo! El módulo de Exámenes Complementarios está completamente implementado y funcional. 🎉
