// Codes from the sign-up hook (Supabase) and from the API (not_activated).
export const AUTH_ERRORS = ['invite_required', 'invite_invalid', 'not_activated'] as const;
export type AuthError = (typeof AUTH_ERRORS)[number];

export const isAuthError = (value: string | null): value is AuthError =>
  AUTH_ERRORS.some((code) => code === value);