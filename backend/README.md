# Foxy Email Backend

Backend mínimo en Node.js para envío de correos vía SMTP con Nodemailer. Las credenciales SMTP se leen de Supabase (tabla `smtp_configs`); la contraseña se almacena cifrada y solo se descifra en este servicio.

---

## Flujo de correo para veterinarias (multi-tenant)

**Tú (dueño de la plataforma)** configuras el backend **una sola vez**. Después, cada veterinaria usa su propio correo sin que tú tengas que escribir credenciales de cada una.

| Quién | Qué hace | Cuántas veces |
|-------|----------|----------------|
| **Tú (plataforma)** | Despliegas este backend y configuras las variables del backend y del frontend (ver más abajo). | **Una vez** para todas las veterinarias |
| **Cada veterinaria (cliente)** | En la app: Preferencias → Configuración de correo → Ingresa **su** correo (Gmail, Yahoo, Outlook, etc.) y contraseña/App Password → Guardar. | **Una vez por clínica** (lo hace ella misma) |
| **Cada veterinaria** | Registra pacientes y dueños (con email del dueño), factura, envía facturas por correo, agenda citas y programa recordatorios por correo. | Uso normal |

**Flujo de uso:**

1. La veterinaria se registra en Foxy VMS (veterinaria@gmail.com, Yahoo, Outlook, etc.).
2. La veterinaria registra pacientes y datos de los dueños (incluido correo, ej. dueño@correo.com).
3. La veterinaria factura y envía por correo al propietario (el correo sale desde la cuenta que la veterinaria configuró en SMTP).
4. La veterinaria agenda citas y configura recordatorios por correo.

Cada clínica envía desde **su propia** cuenta de correo; tú no escribes credenciales de clientes ni de dueños.

## Dependencias

- express
- nodemailer
- @supabase/supabase-js
- dotenv

## Variables de entorno

Crea un archivo `.env` en la carpeta `backend/` con:

```env
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key

ENCRYPTION_KEY=tu_clave_secreta_de_32_caracteres_minimo
API_KEY=tu_api_key_secreta

PORT=3001
```

| Variable | Descripción |
|----------|-------------|
| SUPABASE_URL | URL del proyecto Supabase |
| SUPABASE_SERVICE_ROLE_KEY | Service role key (Dashboard > Settings > API) |
| ENCRYPTION_KEY | Clave para descifrar contraseñas SMTP (32+ caracteres recomendado) |
| API_KEY | Clave para autorizar peticiones (header `x-api-key` o `Authorization: Bearer`) |
| PORT | Puerto del servidor (opcional, default 3001) |

## Ejecución

```bash
cd backend
npm install
npm start
```

Desarrollo con recarga automática:

```bash
npm run dev
```

## Endpoint

**POST /api/send-email**

- Headers: `Content-Type: application/json`, `x-api-key: <API_KEY>` (o `Authorization: Bearer <API_KEY>`)
- Body: `tenant_id`, `to_email`, `subject` (requeridos); opcionales: `to_name`, `html`, `text`, `email_type`, `owner_id`, `patient_id`, `appointment_id`

El backend obtiene la configuración SMTP del tenant en Supabase, descifra la contraseña, envía el correo con Nodemailer y registra el resultado en `email_logs`.

## Despliegue

Puedes desplegar en Vercel, Netlify (Node), Railway, Fly.io, etc. Configura las variables de entorno en la plataforma y apunta el frontend a la URL del backend (por ejemplo `VITE_EMAIL_API_URL=https://tu-backend.vercel.app`).
