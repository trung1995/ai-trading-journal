import { z } from 'zod';

export const ERROR_CODES = [
  'validation_failed', 'bad_request', 'unauthorized', 'forbidden', 'not_found',
  'conflict', 'payload_too_large', 'unsupported_media_type', 'rate_limited',
  'internal', 'upstream_failed', 'unavailable', 'not_activated', 'quota_exceeded',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const ErrorDetail = z.object({ path: z.string(), message: z.string() });
export type ErrorDetail = z.infer<typeof ErrorDetail>;

export const ApiErrorBody = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    details: z.array(ErrorDetail).optional(),
    requestId: z.string(),
  }),
});

export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
