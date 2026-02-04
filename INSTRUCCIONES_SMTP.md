# Guía de Implementación - Sistema de Correo Electrónico con SMTP

Las veterinarias envían correos a sus clientes usando **su propio correo** (Gmail, Outlook, Yahoo, etc.) vía SMTP directo con **Nodemailer** en un backend Node.js. No se usa Resend ni Edge Functions para el envío.

---

## Requisitos Previos

1. Cuenta de **Supabase** con el proyecto configurado
2. Acceso al **SQL Editor** de Supabase
3. Un **backend Node.js** desplegado (Vercel, Netlify, Railway, Fly.io) con los endpoints de correo

---

## Paso 1: Crear las Tablas en Supabase

1. Abre el **SQL Editor** en tu proyecto Supabase.
2. Ejecuta el script `supabase_smtp_config_schema.sql` (copiando todo su contenido).

Se crearán:

- **smtp_configs**: configuración SMTP por veterinaria (las contraseñas se guardan cifradas por el backend).
- **email_logs**: registro de correos enviados para auditoría.

---

## Paso 2: Backend Node.js (envío y guardado de configuración)

El envío de correos y el guardado seguro de la configuración SMTP se hacen en un **backend Node.js** (carpeta `backend/`), no en Supabase Edge Functions.

### Variables de entorno del backend

Crea un archivo `.env` en `backend/` (o configúralas en tu plataforma de despliegue) con:

| Variable | Descripción |
|----------|-------------|
| SUPABASE_URL | URL del proyecto Supabase |
| SUPABASE_SERVICE_ROLE_KEY | Service role key (Dashboard > Settings > API) |
| ENCRYPTION_KEY | Clave para cifrar/descifrar contraseñas SMTP (32+ caracteres recomendado) |
| API_KEY | Clave para autorizar peticiones (header `x-api-key` o `Authorization: Bearer`) |
| PORT | Puerto del servidor (opcional, por defecto 3001) |

Detalle en `backend/README.md`.

### Endpoints

- **POST /api/send-email**: recibe `tenant_id`, `to_email`, `subject` y opcionales (`to_name`, `html`, `text`, etc.). Lee la configuración SMTP del tenant en Supabase, descifra la contraseña, envía con Nodemailer y registra en `email_logs`.
- **POST /api/smtp-config**: recibe `tenant_id`, `user`, `password`, `from_name`, `host`, `port`, `secure`. Cifra la contraseña y guarda/actualiza en `smtp_configs`. Así las credenciales nunca se almacenan en claro.

### Ejecución local

```bash
cd backend
npm install
npm start
```

### Despliegue

Despliega el backend en Vercel, Netlify (Node), Railway, Fly.io, etc., y configura allí las mismas variables de entorno. La URL base del backend (por ejemplo `https://tu-app.vercel.app`) se usará en el frontend.

---

## Paso 3: Configurar el Frontend para usar el Backend

En el proyecto frontend (Vite), define en `.env` o `.env.local`:

- **VITE_EMAIL_API_URL**: URL base del backend (ej. `https://tu-backend.vercel.app`).
- **VITE_EMAIL_API_KEY**: mismo valor que `API_KEY` del backend (para el header `x-api-key`).

Ejemplo:

```env
VITE_EMAIL_API_URL=https://tu-backend.vercel.app
VITE_EMAIL_API_KEY=tu_api_key_secreta
```

Si `VITE_EMAIL_API_URL` no está definida, el frontend intentará usar la Edge Function de Supabase `send-email` (legacy). Para el flujo recomendado, usa siempre el backend Node.

---

## Paso 4: Configuración SMTP en la Aplicación (simplificada)

La veterinaria solo tiene que ingresar:

1. **Correo del remitente** (ej. `clinicavet@gmail.com`)
2. **Contraseña o App Password**
3. **Nombre del remitente** (opcional)

El sistema **detecta el proveedor** por el dominio y asigna automáticamente servidor y puerto:

- **Gmail / Google** → smtp.gmail.com:587
- **Outlook / Hotmail** → smtp-mail.outlook.com:587
- **Yahoo** → smtp.mail.yahoo.com:587
- **Microsoft 365** → smtp.office365.com:587
- **Dominio propio** (ej. @veterinaria.com) → por defecto smtp.&lt;dominio&gt;:587. Si falla, se muestra un mensaje indicando que debe usarse la **Configuración avanzada** y consultar con el proveedor de correo (hosting o IT) los datos SMTP correctos.

### Configuración avanzada (correo corporativo)

Si el correo es de un dominio propio y el envío falla, se puede abrir **“Configuración avanzada”** y completar manualmente:

- Servidor SMTP (ej. smtp.office365.com o mail.tudominio.com)
- Puerto (587 TLS o 465 SSL)
- Usar SSL si aplica

Mensaje recomendado si falla con dominio propio: *“Tu dominio requiere configuración manual de servidor SMTP. Consulta con tu proveedor de correo (hosting o IT) los datos correctos y complétalos en Configuración avanzada.”*

---

## Paso 5: Obtener Credenciales (App Passwords)

### Gmail

1. Activa la **verificación en 2 pasos** en tu cuenta de Google.
2. Crea una **App Password**: https://myaccount.google.com/apppasswords  
   - Aplicación: “Correo”, dispositivo “Otro” (nombre: p. ej. “Foxy VMS”).  
   - Usa la contraseña de 16 caracteres generada (no la contraseña normal de Gmail).

### Outlook / Hotmail

- Servidor y puerto se configuran solos (smtp-mail.outlook.com:587).
- Usa tu contraseña normal o una App Password si la tienes configurada.

### Yahoo

- Genera una **App Password** en la configuración de seguridad de Yahoo.
- Servidor y puerto se configuran solos (smtp.mail.yahoo.com:587).

---

## Paso 6: Probar la Configuración

1. Guarda la configuración en el formulario (correo + contraseña/App Password).
2. Pulsa **“Probar configuración”**.
3. Revisa la bandeja de entrada (y spam) del correo configurado.
4. Si llega el correo de prueba, la configuración es correcta.

---

## Uso del Sistema de Correo

El frontend llama al backend con `sendEmail`, `sendAppointmentReminder`, `sendVaccinationReminder` y `sendCustomEmail` desde `src/lib/emailService.js`. Si `VITE_EMAIL_API_URL` está definida, todas esas llamadas usan `POST /api/send-email` del backend Node.

Ejemplos de uso (envío de recordatorios y correos personalizados) siguen igual que antes; solo cambia que el envío lo hace el backend Node en lugar de la Edge Function.

---

## Verificar Logs

En Supabase, tabla `email_logs`:

```sql
SELECT to_email, subject, status, sent_at, error_message
FROM email_logs
WHERE tenant_id = 'tu-tenant-id'
ORDER BY created_at DESC
LIMIT 50;
```

---

## Solución de Problemas

- **“No se encontró configuración SMTP activa”**: Comprueba que la configuración esté guardada y que el backend pueda leer `smtp_configs` (Supabase URL y service role key).
- **“Authentication failed”**: Verifica usuario/contraseña; en Gmail usa App Password y verificación en 2 pasos.
- **“Connection timeout”**: Revisa servidor y puerto; en dominios propios usa Configuración avanzada con los datos que te dé tu proveedor.
- **Correo corporativo no envía**: Usa Configuración avanzada e introduce el servidor SMTP y puerto correctos (p. ej. smtp.office365.com:587 para Microsoft 365).

---

## Seguridad

- Las credenciales SMTP **nunca** se exponen en el frontend.
- Las contraseñas se guardan **cifradas** en Supabase; solo el backend las descifra (y las cifra al guardar vía `POST /api/smtp-config`).
- El backend debe estar protegido con `API_KEY` (header `x-api-key` o `Authorization: Bearer`).
- Usa **App Passwords** en Gmail/Yahoo cuando sea posible.

---

## Archivos Relevantes

- `supabase_smtp_config_schema.sql` – Tablas `smtp_configs` y `email_logs`
- `backend/package.json` – Dependencias del backend (express, nodemailer, @supabase/supabase-js, dotenv)
- `backend/src/index.js` – Servidor Express, `POST /api/send-email` y `POST /api/smtp-config`
- `backend/README.md` – Variables de entorno y uso del backend
- `src/lib/smtpProviderDetection.js` – Detección de proveedor por dominio del correo
- `src/lib/emailService.js` – Llamadas al backend (o fallback a Edge Function)
- `src/components/SMTPConfig.jsx` – Formulario simplificado + configuración avanzada
- `src/components/SendEmailModal.jsx` – Modal para enviar correos personalizados

---

Con esto, cada veterinaria puede usar su propio correo (Gmail, Outlook, Yahoo o corporativo) con registro simplificado (correo + contraseña/App Password) y, si hace falta, configuración avanzada para dominios propios.
