// =========================================================
// Supabase Edge Function - Enviar correo solo con SMTP
// =========================================================
// Lee la configuración SMTP del tenant en smtp_configs, descifra la contraseña
// y envía el correo con Nodemailer (SMTP). No se usan APIs externas.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import nodemailer from "npm:nodemailer@6.9.10"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface EmailRequest {
  tenant_id: string
  to_email: string
  to_name?: string
  subject: string
  html?: string
  text?: string
  email_type?: string
  owner_id?: string
  patient_id?: string
  appointment_id?: string
}

// Clave de 32 bytes (truncar o rellenar con ceros, igual que en smtp-config)
function getKeyBytes(encryptionKey: string): Uint8Array {
  const buf = new TextEncoder().encode(encryptionKey)
  const out = new Uint8Array(32)
  out.set(buf.slice(0, 32))
  return out
}

// Descifrar contraseña SMTP (formato: base64(iv 12 + authTag 16 + ciphertext), AES-256-GCM)
async function decryptPassword(encryptedB64: string, encryptionKey: string): Promise<string> {
  if (!encryptionKey || !encryptedB64 || encryptedB64.length < 40) return encryptedB64
  try {
    const raw = Uint8Array.from(atob(encryptedB64), c => c.charCodeAt(0))
    if (raw.length < 12 + 16 + 1) return encryptedB64
    const iv = raw.slice(0, 12)
    const authTag = raw.slice(12, 28)
    const ciphertext = raw.slice(28)
    const key = await crypto.subtle.importKey('raw', getKeyBytes(encryptionKey), { name: 'AES-GCM' }, false, ['decrypt'])
    const combined = new Uint8Array(ciphertext.length + authTag.length)
    combined.set(ciphertext)
    combined.set(authTag)
    const dec = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      key,
      combined
    )
    return new TextDecoder().decode(dec)
  } catch {
    return encryptedB64
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const emailData: EmailRequest = await req.json()
    if (!emailData.tenant_id || !emailData.to_email || !emailData.subject) {
      return new Response(
        JSON.stringify({ error: 'Faltan datos requeridos: tenant_id, to_email, subject' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { data: smtpRow, error: configError } = await supabaseClient
      .from('smtp_configs')
      .select('*')
      .eq('tenant_id', emailData.tenant_id)
      .eq('is_active', true)
      .maybeSingle()

    if (configError || !smtpRow) {
      return new Response(
        JSON.stringify({
          error: 'No hay correo configurado. Ve a Preferencias → Configuración avanzada de correo y configura usuario, contraseña y servidor SMTP.',
          details: configError?.message,
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const encKey = Deno.env.get('ENCRYPTION_KEY') ?? ''
    const passwordPlain = encKey
      ? await decryptPassword(smtpRow.password, encKey)
      : smtpRow.password

    const transporter = nodemailer.createTransport({
      host: smtpRow.host,
      port: Number(smtpRow.port) || 587,
      secure: Boolean(smtpRow.secure),
      auth: { user: smtpRow.user, pass: passwordPlain },
    })

    const fromName = smtpRow.from_name || smtpRow.from_email
    const htmlContent = emailData.html || (emailData.text ? `<p>${String(emailData.text).replace(/\n/g, '<br>')}</p>` : '')

    await transporter.sendMail({
      from: `"${fromName}" <${smtpRow.from_email}>`,
      to: emailData.to_email,
      subject: emailData.subject,
      text: emailData.text || (emailData.html ? emailData.html.replace(/<[^>]+>/g, '') : ''),
      html: emailData.html || undefined,
    })

    await supabaseClient.from('email_logs').insert({
      tenant_id: emailData.tenant_id,
      to_email: emailData.to_email,
      to_name: emailData.to_name ?? null,
      subject: emailData.subject,
      email_type: emailData.email_type || 'custom',
      owner_id: emailData.owner_id ?? null,
      patient_id: emailData.patient_id ?? null,
      appointment_id: emailData.appointment_id ?? null,
      status: 'sent',
      sent_at: new Date().toISOString(),
    })

    return new Response(
      JSON.stringify({ success: true, message: 'Correo enviado correctamente' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: unknown) {
    console.error('Error enviando correo:', err)
    const msg = err instanceof Error ? err.message : String(err)
    return new Response(
      JSON.stringify({ error: 'Error al enviar el correo', details: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
