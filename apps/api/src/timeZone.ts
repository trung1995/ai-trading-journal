const DEFAULT_TIME_ZONE = 'Europe/Kyiv';

// The client sends an IANA name; anything Intl doesn't know falls back to the default.
export function safeTimeZone(tz: string | undefined): string {
  if (!tz) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}