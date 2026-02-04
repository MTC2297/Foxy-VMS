# Guía: datos que debes escribir (solo una vez)

Esta guía indica **qué valores** debes poner y **dónde obtenerlos**. Solo lo haces **una vez**; después cada veterinaria configura su propio correo en la app.

---

## Paso 1: Backend — archivo `backend/.env`

Crea o edita el archivo **`backend/.env`** (en la carpeta `backend/`). Copia el contenido de `backend/env.template` y sustituye los valores como se indica abajo.

### Qué escribir en `backend/.env`

| Variable | Dónde obtener el valor | Ejemplo |
|----------|------------------------|---------|
| **SUPABASE_URL** | En Supabase: **Project Settings** (ícono engranaje) → **API** → sección "Project URL". | `https://abcdefgh.supabase.co` |
| **SUPABASE_SERVICE_ROLE_KEY** | En Supabase: **Project Settings** → **API** → sección "Project API keys" → **service_role** (clave larga; no la expongas en el frontend). | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` |
| **ENCRYPTION_KEY** | La inventas tú: una frase o cadena de **al menos 32 caracteres** (se usa para cifrar contraseñas SMTP en la base de datos). Ejemplo: `MiClaveSecretaParaFoxy2024!` | Una frase larga que solo tú conozcas |
| **PORT** | Opcional. Puerto donde escucha el backend. Por defecto `3001`. | `3001` |

**Ejemplo completo de `backend/.env`:**

```env
SUPABASE_URL=https://abcdefgh.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIs...
ENCRYPTION_KEY=MiClaveSecretaParaFoxy2024Minimo32Caracteres
PORT=3001
```

(Sustituye cada valor por el tuyo.)

---

## Paso 2: Frontend — archivo `.env` en la raíz del proyecto Admin (opcional)

En la **raíz del proyecto** (carpeta donde está el frontend, p. ej. `foxy-app Admin/`), puedes crear o editar **`.env`** solo si necesitas indicar la URL del backend:

### Qué escribir en el `.env` del frontend

| Variable | Valor | Nota |
|----------|--------|------|
| **VITE_EMAIL_API_URL** | En **desarrollo**: puedes dejarla **vacía** (el frontend usará el proxy de Vite y evitará "Failed to fetch"). En **producción**: la URL de tu backend (ej. `https://tu-backend.vercel.app`). | Sin barra final si la pones |

**Ejemplo (desarrollo local, con proxy — recomendado):**

```env
VITE_EMAIL_API_URL=
```

(Dejar `VITE_EMAIL_API_URL` vacía hace que el frontend use la ruta relativa `/api`; Vite redirige al backend en `127.0.0.1:3001`.)

**Ejemplo (producción):**

```env
VITE_EMAIL_API_URL=https://tu-backend.vercel.app
```

Después de guardar el `.env` del frontend, **reinicia** el servidor de desarrollo (`npm run dev`) para que cargue las variables.

**Si aparece "Failed to fetch":** el frontend no puede conectar con el backend.

1. **Misma URL que la app:** Si entras a la app por **http://localhost:5173**, en el `.env` del frontend pon **`VITE_EMAIL_API_URL=http://localhost:3001`** (mismo “localhost”). Si entras por **http://127.0.0.1:5173**, pon **`VITE_EMAIL_API_URL=http://127.0.0.1:3001`**. Reinicia el frontend después de cambiar el `.env`.

2. **Comprobar el backend en el navegador:** Con el backend en marcha, abre en una pestaña la misma base que uses arriba: **http://localhost:3001/health** o **http://127.0.0.1:3001/health**. Debes ver algo como `{"ok":true,"service":"foxy-email-backend"}`. Si no carga, el backend no está bien arrancado o no está en el puerto 3001.

3. **Consola del navegador (F12 → Console):** Al pulsar "Enviar por correo" debe salir `[Foxy Email] Enviando a: http://...`. Si la URL que ves ahí no abre en el navegador (sustituye `/api/send-email` por `/health`), el backend no es accesible desde el navegador.

---

## Paso 3: Arrancar el backend

En una terminal, desde la carpeta `backend/`:

```bash
cd backend
npm install
npm start
```

Para desarrollo con recarga automática:

```bash
npm run dev
```

### Si sale "EADDRINUSE: address already in use :::3001"

Significa que el puerto 3001 ya está en uso (a menudo porque el backend ya está corriendo).

- **Opción 1 — El backend ya está corriendo:** No hagas nada; puedes usar la app. El frontend debe tener `VITE_EMAIL_API_URL=http://localhost:3001`.
- **Opción 2 — Quieres reiniciar el backend:** Libera el puerto y vuelve a arrancar:
  ```bash
  # Ver qué proceso usa el 3001 (anota el número PID)
  lsof -i :3001
  # Matar ese proceso (sustituye 30764 por el PID que te salió)
  kill 30764
  cd backend && npm start
  ```
- **Opción 3 — Usar otro puerto:** Arranca en el 3002 (y en el frontend pon `VITE_EMAIL_API_URL=http://localhost:3002`):
  ```bash
  PORT=3002 npm start
  ```

---

## Resumen rápido

| Archivo | Variables que debes escribir |
|---------|------------------------------|
| **backend/.env** | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` (y opcional `PORT`). |
| **frontend/.env** (raíz Admin) | Opcional: `VITE_EMAIL_API_URL` (solo en producción si el backend está en otra URL). |

**Una vez hecho esto:** las veterinarias inician sesión con **correo y contraseña** (con los que se registran en la app). El envío de correos se hace **solo con la configuración SMTP** que cada una introduce en **Selección Manual** o en **Preferencias → Configuración avanzada de correo**. No se usa API key ni APIs externas.

---

## Siguiente paso: enviar correos a los clientes registrados

Para que la app pueda enviar correos **a los clientes (dueños) registrados**, haz lo siguiente en este orden:

### 1. Backend listo

- Archivo **`backend/.env`** con `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `ENCRYPTION_KEY` (ver Paso 1 arriba).
- Backend **en marcha**: en una terminal, `cd backend` y `npm start` (o `npm run dev`).
- Comprueba en el navegador: **http://localhost:3001/health** debe responder `{"ok":true,"service":"foxy-email-backend"}`.

### 2. Tablas en Supabase

En tu proyecto de Supabase deben existir (o créalas con el SQL Editor):

- **`smtp_configs`**: donde se guarda la configuración SMTP de cada veterinaria (tenant_id, host, port, user, password cifrada, from_name, from_email, etc.).
- **`email_logs`**: donde el backend registra cada envío (tenant_id, to_email, subject, status, etc.).

Si no las tienes, créalas en Supabase → **SQL Editor**. Ejemplo mínimo (ajusta si tu tabla de veterinarias no se llama `tenants`):

```sql
CREATE TABLE IF NOT EXISTS smtp_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE,
  host TEXT NOT NULL,
  port INTEGER DEFAULT 587,
  secure BOOLEAN DEFAULT false,
  "user" TEXT NOT NULL,
  password TEXT NOT NULL,
  from_name TEXT,
  from_email TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false,
  last_test_at TIMESTAMPTZ,
  last_test_result TEXT,
  last_test_error TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  to_email TEXT NOT NULL,
  to_name TEXT,
  subject TEXT NOT NULL,
  email_type TEXT DEFAULT 'custom',
  owner_id UUID,
  patient_id UUID,
  appointment_id UUID,
  status TEXT NOT NULL,
  sent_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### 3. Configurar SMTP en la app (por veterinaria)

Cada veterinaria debe configurar **su** correo en la app:

1. Iniciar sesión con su correo y contraseña.
2. Ir a **Preferencias** (ícono de usuario o engranaje) → sección **Configuración de correo**.
3. Pulsar **«Configuración avanzada de correo»**.
4. Completar:
   - **Correo electrónico** (ej. veterinaria@gmail.com).
   - **Contraseña** o App Password (Gmail/Outlook suelen pedir «Contraseña de aplicación»).
   - **Nombre del remitente** (ej. nombre de la clínica).
5. Opcional: **Configuración avanzada** (servidor SMTP y puerto) si el correo es corporativo.
6. Pulsar **Guardar** y, si quieren, **Probar configuración**.

Sin este paso, al intentar enviar un correo la app responderá que no hay correo configurado.

**Si usas Microsoft 365 o Outlook con dominio propio (ej. @soportedinamico):**

- **Servidor:** `smtp.office365.com` — **Puerto:** 587 — **Seguro:** desactivado (usa STARTTLS).
- **Usuario:** tu correo completo (ej. `usuario@soportedinamico.com`).
- Si tienes **verificación en dos pasos (2FA):** no uses la contraseña normal. Crea una **contraseña de aplicación** en tu cuenta Microsoft (Seguridad → Contraseñas de aplicación) y úsala en el campo Contraseña.
- Si aparece **535 5.7.139 "Authentication unsuccessful"**: en el **centro de administración de Microsoft 365** hay que habilitar **Autenticación SMTP** para ese buzón: Usuarios activos → selecciona el usuario → pestaña Correo → Autenticación de correo → habilitar "Autenticado SMTP". Sin esto, Microsoft rechaza el inicio de sesión SMTP.

### 4. Enviar correos a clientes desde la app

Hoy la app envía correos a clientes desde **Facturación**:

1. Ir al módulo **Facturación** (o **Prescriptions**).
2. Abrir una **receta** o **instrucciones de cuidado** de un paciente que tenga **dueño con email** registrado.
3. Pulsar **«Enviar por Correo»**.
4. El correo se envía al **email del dueño** registrado en Pacientes/Dueños.

El backend usa la configuración SMTP de la veterinaria logueada y envía el correo a ese cliente. Si el dueño no tiene email, la app lo avisará; hay que completar el email del dueño en Pacientes/Dueños.

---

**Resumen:** Backend en marcha → tablas `smtp_configs` y `email_logs` en Supabase → cada veterinaria configura su SMTP en Preferencias → desde Facturación, «Enviar por Correo» envía al email del dueño del paciente.
