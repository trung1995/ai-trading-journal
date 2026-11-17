import { ApiErrorBody } from '@journal/shared';
import { supabase } from './supabase'

const API = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  // null when the response wasn't our JSON error shape (e.g. an HTML 502 from a proxy).
  constructor(public status: number, public body: ApiErrorBody | null) {
    super(`API error ${status}`);
  }
}

export async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function api<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeader()),
      ...(init?.headers || {}),
    }
  });

  if (res.status === 401) {
    if (!retried) {
      const { error } = await supabase.auth.refreshSession();
      if (!error) return api<T>(path, init, true);
    }
    await supabase.auth.signOut({ scope: 'local' });
    // Not a component, so no router here; a full reload also clears any stale client state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
    throw new ApiError(401, null);
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, ApiErrorBody.safeParse(body).data ?? null);
  return body as T;
}