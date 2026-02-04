# 📋 Instrucciones: Módulo de Consentimientos Informados

## 🎯 Objetivo
Implementar un sistema completo para registrar y gestionar consentimientos informados para procedimientos veterinarios (cirugías, anestesia, eutanasia, procedimientos de riesgo, etc.), incluyendo firmas digitales del propietario y veterinario.

---

## 📝 Paso 1: Ejecutar el Script SQL

1. **Abre Supabase Dashboard**
   - Ve a tu proyecto en https://supabase.com
   - Navega a **SQL Editor**

2. **Ejecuta el script**
   - Copia y pega el contenido del archivo `supabase_informed_consents_schema.sql`
   - Haz clic en **Run** o presiona `Ctrl+Enter` (Windows/Linux) o `Cmd+Enter` (Mac)

3. **Verifica que se ejecutó correctamente**
   - Deberías ver el mensaje: "Success. No rows returned"
   - Verifica en **Table Editor** que existe la tabla `informed_consents`

---

## ✅ Paso 2: Verificar la Implementación

1. **Recarga la aplicación**
   - Recarga completamente la página (Ctrl+Shift+R o Cmd+Shift+R)

2. **Abre un expediente de paciente**
   - Ve a **Pacientes**
   - Haz clic en **Ver Expediente** de cualquier paciente

3. **Navega al módulo**
   - En el menú de navegación del expediente, haz clic en **"Consentimientos Informados"**
   - Deberías ver un botón **"Nuevo Consentimiento Informado"**

4. **Prueba registrar un consentimiento**
   - Haz clic en **"Nuevo Consentimiento Informado"**
   - Completa el formulario:
     - **Tipo de Consentimiento**: Selecciona (Cirugía, Anestesia, Eutanasia, etc.)
     - **Nombre del Procedimiento**: Ej: Ovariohisterectomía
     - **Descripción**: Describe el procedimiento
     - **Riesgos**: Describe los riesgos
     - **Beneficios**: Describe los beneficios
     - **Información del Propietario**: Nombre, relación, contacto
     - **Firma del Propietario**: Dibuja la firma en el canvas (requerido)
     - **Información del Veterinario**: Selecciona veterinario y opcionalmente firma
   - Haz clic en **"Guardar Consentimiento"**

5. **Verifica el historial**
   - Después de guardar, deberías ver el consentimiento en el historial
   - Los consentimientos se ordenan por fecha (más recientes primero)
   - Las firmas se muestran como imágenes

---

## 🔧 Características del Módulo

### Tipos de Consentimiento:
- ✅ **Cirugía** - Para procedimientos quirúrgicos
- ✅ **Anestesia** - Para procedimientos que requieren anestesia
- ✅ **Eutanasia** - Para procedimientos de eutanasia
- ✅ **Procedimiento de Riesgo** - Para procedimientos de alto riesgo
- ✅ **Otro** - Otros tipos de consentimientos

### Secciones del Formulario:

#### 1. Información del Procedimiento:
- Tipo de consentimiento (requerido)
- Nombre del procedimiento (requerido)
- Descripción detallada
- Riesgos asociados
- Beneficios esperados
- Alternativas al procedimiento

#### 2. Información del Propietario/Tutor:
- Nombre completo (requerido)
- Relación con la mascota (Propietario, Persona Autorizada, Tutor Legal)
- Número de identificación
- Teléfono de contacto
- Email de contacto

#### 3. Firma Digital del Propietario:
- Canvas para dibujar la firma (requerido)
- Soporte para mouse y touch (dispositivos móviles)
- Botón para limpiar la firma

#### 4. Información del Veterinario:
- Veterinario responsable (opcional)
- Cédula profesional (opcional)
- Firma digital del veterinario (opcional)

#### 5. Testigos (Opcional):
- Nombre del primer testigo
- Nombre del segundo testigo

#### 6. Información Adicional:
- Fecha de expiración (opcional)
- Notas adicionales

---

## 🐛 Solución de Problemas

### Error: "Could not find the table 'informed_consents'"
**Solución:**
1. Verifica que ejecutaste el script SQL correctamente
2. Verifica en Supabase Table Editor que la tabla existe
3. Recarga completamente la aplicación (Ctrl+Shift+R)

### La firma no se guarda
**Solución:**
1. Asegúrate de dibujar algo en el canvas antes de guardar
2. Verifica que el canvas está inicializado correctamente
3. Prueba hacer clic y arrastrar en el canvas para dibujar

### El formulario no se guarda
**Solución:**
1. Verifica que completaste los campos requeridos (marcados con *)
2. Verifica que la firma del propietario está presente
3. Verifica la consola del navegador para ver errores específicos
4. Verifica que las políticas RLS permiten INSERT

---

## 📊 Estructura de la Base de Datos

La tabla `informed_consents` incluye:
- **Información del procedimiento**: tipo, nombre, descripción, riesgos, beneficios, alternativas
- **Información del propietario**: nombre, relación, contacto, identificación
- **Firmas digitales**: firma del propietario (requerida), firma del veterinario (opcional)
- **Testigos**: nombres de testigos (opcional)
- **Vinculación**: referencia a procedimientos quirúrgicos relacionados
- **Estado**: draft, signed, revoked, expired
- **Fechas**: fecha del consentimiento, expiración, revocación
- **Metadatos**: notas, fechas de creación/actualización

---

## 🚀 Próximos Pasos (Opcional)

1. **Generación de PDF**: Generar documento PDF del consentimiento con firmas
2. **Vinculación automática**: Vincular automáticamente con procedimientos quirúrgicos
3. **Plantillas**: Crear plantillas predefinidas por tipo de procedimiento
4. **Notificaciones**: Alertar cuando un consentimiento está por expirar
5. **Revocación**: Permitir revocar consentimientos con razón y fecha

---

## ✅ Verificación Final

- [ ] Script SQL ejecutado sin errores
- [ ] Tabla `informed_consents` visible en Supabase Table Editor
- [ ] Botón "Consentimientos Informados" visible en el menú del expediente
- [ ] Formulario de registro funciona correctamente
- [ ] Las firmas se pueden dibujar en el canvas
- [ ] Los consentimientos se guardan y muestran en el historial
- [ ] Las firmas se muestran como imágenes en el historial
- [ ] Los consentimientos se ordenan por fecha (más recientes primero)

---

¡Listo! El módulo de Consentimientos Informados está completamente implementado y funcional. 🎉
