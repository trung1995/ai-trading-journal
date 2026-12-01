import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import type { ApiErrorBody, ErrorCode, ErrorDetail } from '@journal/shared';

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
  }
}

export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(400, 'validation_failed', 'Проверь данные запроса',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return result.data;
}

export function sendError(
  request: FastifyRequest, reply: FastifyReply,
  status: number, code: ErrorCode, message: string, details?: ErrorDetail[],
) {
  const body: ApiErrorBody = { error: { code, message, details, requestId: request.id } };
  return reply.code(status).send(body)
}