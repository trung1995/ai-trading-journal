import { createClient } from '@supabase/supabase-js';
import { env } from './env';

export type DownloadAudio = (authorization: string, path: string) => Promise<Blob | null>;
export type DeleteAudio = (authorization: string, path: string) => Promise<void>;

export const downloadAudio: DownloadAudio = async (authorization, path) => {
  const { data, error } = await storageAs(authorization).download(path);
  return error || !data ? null : data;
}

export const deleteAudio: DeleteAudio = async (authorization, path) => {
  const { data, error } = await storageAs(authorization).remove([path]);
  if (error) throw error;
  // Without a delete policy Storage reports success and deletes nothing: check what was removed.
  if (data.length === 0) throw new Error('recording was not deleted');
};

export function storageAs(authorization: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false }
  }).storage.from('voice-notes')
}