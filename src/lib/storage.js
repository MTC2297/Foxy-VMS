import { supabase } from './supabaseClient';

export const PATIENT_MEDIA_BUCKET = 'patient-media';

export async function uploadPatientFile({ patientId, file, prefix = 'general' }) {
  const safeName = (file?.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${patientId}/${prefix}/${Date.now()}_${safeName}`;
  const { error } = await supabase.storage.from(PATIENT_MEDIA_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false
  });
  if (error) throw error;
  return { bucket: PATIENT_MEDIA_BUCKET, path };
}

export function getPublicUrl(path) {
  const { data } = supabase.storage.from(PATIENT_MEDIA_BUCKET).getPublicUrl(path);
  return data?.publicUrl;
}

