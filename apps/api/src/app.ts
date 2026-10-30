import Fastify from 'fastify';
import { env } from './env';
import { chatRoutes } from './routes/chat';
import cors from '@fastify/cors';

export function buildApp() {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug'},
  });

  app.get('/health', async () => ({ ok: true }));

  app.register(cors, {
    origin: [env.WEB_ORIGIN],
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.register(chatRoutes)

  return app;
}