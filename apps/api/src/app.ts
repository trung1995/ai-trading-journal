import Fastify from 'fastify';
import { env } from './env';
import { chatRoutes } from './routes/chat';
import { planRoutes } from './routes/plan';
import { diaryRoutes } from './routes/diary';
import cors from '@fastify/cors';
import { db } from './db/client';
import { sql } from 'drizzle-orm';
import { requireUser } from './auth';
import { voiceRoutes } from './routes/voice';
import { AppError, sendError } from './errors';
import type { ErrorCode } from '@journal/shared';
import { randomUUID } from 'node:crypto';
import type { FastifyError } from 'fastify';

export function buildApp() {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug' },
    genReqId: () => randomUUID(),
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  app.setErrorHandler<FastifyError>((err, request, reply) => {
    if (err instanceof AppError) {
      if (err.status >= 500) request.log.error({ err }, err.message);
      return sendError(request, reply, err.status, err.code, err.message, err.details);
    }

    const status = err.statusCode ?? 500;
    if (status < 500) {
      request.log.info({ err }, 'client error');
      const code: ErrorCode =
        status === 413 ? 'payload_too_large'
          : status === 415 ? 'unsupported_media_type'
            : 'bad_request';
      return sendError(request, reply, status, code, 'Некорректный запрос');
    }

    request.log.error({ err }, 'unhandled error');
    return sendError(request, reply, 500, 'internal', 'Что-то пошло не так. Попробуйте ещё раз.');
  });

  app.setNotFoundHandler((request, reply) => sendError(request, reply, 404, 'not_found', 'Не найдено'));

  app.get('/health', async () => ({ ok: true }));
  app.get('/health/db', async () => {
    await db.execute(sql`select 1`)
    return { ok: true };
  })

  app.register(cors, {
    origin: [env.WEB_ORIGIN],
    methods: ['GET', 'POST', 'PUT'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    exposedHeaders: ['x-request-id'],
  });

  // Routes that need a user. The hook only applies to routes registered inside this scope.
  app.register(async (scope) => {
    scope.decorateRequest('userId', '');
    scope.addHook('onRequest', requireUser);

    scope.register(chatRoutes);
    scope.register(planRoutes);
    scope.register(diaryRoutes);
    scope.register(voiceRoutes);
  });

  return app;
}