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

export function buildApp() {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug'},
  });

  app.get('/health', async () => ({ ok: true }));
  app.get('/health/db', async () => {
    await db.execute(sql`select 1`)
    return { ok: true };
  })

  app.register(cors, {
    origin: [env.WEB_ORIGIN],
    methods: ['GET', 'POST', 'PUT'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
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