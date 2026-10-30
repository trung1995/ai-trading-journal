import Fastify from 'fastify';
import { env } from './env';

export function buildApp() {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug'},
  });

  app.get('/health', async () => ({ ok: true }));

  return app;
}