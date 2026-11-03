import Fastify from 'fastify';
import { env } from './env';
import { chatRoutes } from './routes/chat';
import cors from '@fastify/cors';
import { db } from './db/client';
import { sql } from 'drizzle-orm';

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
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.register(chatRoutes)

  return app;
}