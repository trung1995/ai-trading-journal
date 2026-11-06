import { supabase } from "./supabase";
import type { Recording } from './useRecorder';

export async function uploadVoice(rec: Recording): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Not signed in');

  const contentType = rec.mineType.split(';')[0];
  const ext = contentType === 'audio/mp4' ? 'mp4' : 'webm';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from('voice-notes')
    .upload(path, rec.blob, { contentType, upsert: false });

  if (error) throw error;
  return path;
}