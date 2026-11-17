import { z } from 'zod';

// Error body the API sends: `badRequest` in apps/api/src/http.ts adds `issues`;
// 401/404/502 and Fastify's own errors carry only `error` (Fastify also adds `message`).
export const ApiErrorBody = z.object({
  error: z.string(),
  message: z.string().optional(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
