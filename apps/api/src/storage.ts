import { createClient } from '@supabase/supabase-js';
import { env } from './env';

export type DownloadAudio = (authorization: string, path: string) => Promise<Blob | null>;

export const downloadAudio: DownloadAudio = async (authorization, path) => {
  const { data, error } = await storageAs(authorization).download(path);
  return error || !data ? null : data;
}

export function storageAs(authorization: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false }
  }).storage.from('voice-notes')
}