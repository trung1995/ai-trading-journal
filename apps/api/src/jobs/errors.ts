import { APICallError } from 'ai';

const PERMANENT_STATUSES = new Set([400, 401, 403, 404, 422]);

export function isPermanentError(err: Error): boolean {
  return APICallError.isInstance(err) && PERMANENT_STATUSES.has(err.statusCode ?? 0);
}

export function retryAfterMs(err: Error): number | null {
  if (!APICallError.isInstance(err)) return null;
  const header = err.responseHeaders?.['retry-after'];
  if (!header) return null;

  const seconds = Number(header);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : new Date(header).getTime() - Date.now();
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, 60_000) : null;
}