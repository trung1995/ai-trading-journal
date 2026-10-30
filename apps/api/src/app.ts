import Fastify from 'fastify';
import { env } from './env';
import { chatRoutes } from './routes/chat';

export function buildApp() {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug'},
  });

  app.get('/health', async () => ({ ok: true }));
  
  app.register(chatRoutes)

  return app;
}