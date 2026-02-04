# Probar el backend de correo

**Para saber qué datos escribir y dónde:** ver **[GUIA_DATOS_A_CONFIGURAR.md](./GUIA_DATOS_A_CONFIGURAR.md)**.

---

## 1. Variables en el frontend

En la raíz del proyecto Admin (donde está el frontend) ya se añadieron al `.env`:

```env
VITE_EMAIL_API_URL=http://localhost:3001
VITE_EMAIL_API_KEY=tu_api_key_secreta
```

**Importante:** Sustituye `tu_api_key_secreta` por el **mismo valor** que tienes en `backend/.env` como `API_KEY`. Si no lo cambias, las peticiones del frontend al backend serán rechazadas.

Después de editar `.env`, reinicia el servidor de desarrollo del frontend (`npm run dev`) para que cargue las nuevas variables.

---

## 2. Probar el backend con curl

Desde la terminal (sustituye `TU_API_KEY` por el valor real de `API_KEY` de `backend/.env` y `TU_TENANT_ID` por un ID de tenant válido de tu Supabase):

```bash
curl -X POST http://localhost:3001/api/send-email \
  -H "Content-Type: application/json" \
  -H "x-api-key: TU_API_KEY" \
  -d '{
    "tenant_id": "TU_TENANT_ID",
    "to_email": "destino@ejemplo.com",
    "subject": "Prueba desde Foxy",
    "html": "<p>Correo de prueba.</p>"
  }'
```

Si el backend y la configuración SMTP del tenant están bien, recibirás una respuesta JSON de éxito y el correo llegará a `destino@ejemplo.com`.

---

## 3. Error "request entity too large" al enviar factura por correo

El backend acepta cuerpos de hasta **50 MB** para permitir PDFs con logo. Si el error persiste:

- **Reinicia el backend** tras cambiar el límite (el proceso debe volver a arrancar).
- **Si usas nginx** delante del backend (producción), añade en el `server` correspondiente:
  ```nginx
  client_max_body_size 50m;
  ```
- El frontend **comprime el logo** de la veterinaria antes de incrustarlo en el PDF para reducir el tamaño del envío.

---

## 4. Resumen

| Dónde | Variable | Valor |
|-------|----------|--------|
| **backend/.env** | `API_KEY` | Tu clave secreta (ej: una contraseña larga) |
| **frontend/.env** | `VITE_EMAIL_API_URL` | `http://localhost:3001` |
| **frontend/.env** | `VITE_EMAIL_API_KEY` | **El mismo valor** que `API_KEY` del backend |
