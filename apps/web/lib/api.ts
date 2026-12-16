import { ApiErrorBody, type ErrorCode } from '@journal/shared';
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
  const error = ApiErrorBody.safeParse(body).data ?? null;

  if (res.status === 403 && error?.error.code === 'not_activated') {
    // The account exists but has no accepted invite: back to the login page with the reason.
    await supabase.auth.signOut({ scope: 'local' });
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?error=not_activated');
    throw new ApiError(403, error);
  }

  if (!res.ok) throw new ApiError(res.status, error);
  return body as T;
}

// The error code of a failed API call: from ApiError, or from the JSON body
// that the AI SDK chat transport puts into Error.message.
export function apiErrorCode(err: unknown): ErrorCode | null {
  if (err instanceof ApiError) return err.body?.error.code ?? null;
  if (!(err instanceof Error)) return null;
  try {
    return ApiErrorBody.safeParse(JSON.parse(err.message)).data?.error.code ?? null;
  } catch {
    return null;
  }
}