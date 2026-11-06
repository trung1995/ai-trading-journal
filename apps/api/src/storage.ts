import { createClient } from '@supabase/supabase-js';
import { env } from './env';

export function storageAs(authorization: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false }
  }).storage.from('voice-notes')
}