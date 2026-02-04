// =========================================================
// Supabase Edge Function - Guardar configuración SMTP
// =========================================================
// Recibe tenant_id, user, password, from_name, from_email, host, port, secure.
// Cifra la contraseña (AES-256-GCM) y guarda/actualiza en smtp_configs.
// No se usan APIs externas.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Clave de 32 bytes para AES-256 (truncar o rellenar con ceros)
function getKeyBytes(encryptionKey: string): Uint8Array {
  const enc = new TextEncoder()
  const buf = enc.encode(encryptionKey)
  const out = new Uint8Array(32)
  out.set(buf.slice(0, 32))
  return out
}

// Cifrar contraseña (formato: base64(iv 12 + authTag 16 + ciphertext), AES-256-GCM)
async function encryptPassword(plain: string, encryptionKey: string): Promise<string> {
  if (!encryptionKey || !plain) return plain
  const keyBytes = getKeyBytes(encryptionKey)
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const result = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    new TextEncoder().encode(plain)
  )
  const resultArr = new Uint8Array(result)
  const tag = resultArr.slice(-16)
  const ciphertext = resultArr.slice(0, -16)
  const combined = new Uint8Array(12 + 16 + ciphertext.length)
  combined.set(iv)
  combined.set(tag)
  combined.set(ciphertext)
  return btoa(String.fromCharCode(...combined))
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const body = await req.json()
    const { tenant_id, user, password, from_name, from_email, host, port, secure } = body as Record<string, unknown>

    if (!tenant_id || !user || !password) {
      return new Response(
        JSON.stringify({ error: 'Faltan datos requeridos: tenant_id, user, password' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const encKey = Deno.env.get('ENCRYPTION_KEY') ?? ''
    const encryptedPassword = encKey
      ? await encryptPassword(String(password), encKey)
      : String(password)

    const fromEmail = (from_email || user)?.toString().trim() || String(user).trim()
    const payload = {
      tenant_id,
      host: (host || `smtp.${String(user).split('@')[1]}`)?.toString().trim(),
      port: Number(port) || 587,
      secure: Boolean(secure),
      user: String(user).trim(),
      password: encryptedPassword,
      from_name: from_name ? String(from_name).trim() : null,
      from_email: fromEmail,
      is_active: true,
      is_verified: false,
    }

    const { data: existing } = await supabaseClient
      .from('smtp_configs')
      .select('id')
      .eq('tenant_id', tenant_id)
      .maybeSingle()

    if (existing) {
      const { error } = await supabaseClient
        .from('smtp_configs')
        .update(payload)
        .eq('id', existing.id)
        .select()
        .single()
      if (error) {
        console.error('Error actualizando smtp_configs:', error)
        return new Response(
          JSON.stringify({ error: error.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    } else {
      const { error } = await supabaseClient
        .from('smtp_configs')
        .insert([payload])
        .select()
        .single()
      if (error) {
        console.error('Error insertando smtp_configs:', error)
        return new Response(
          JSON.stringify({ error: error.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Configuración guardada' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: unknown) {
    console.error('Error guardando smtp-config:', err)
    const msg = err instanceof Error ? err.message : String(err)
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
