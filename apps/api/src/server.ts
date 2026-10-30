import { env } from './env';
import { buildApp } from './app';

const app = buildApp();

try {
  await app.listen({ port: env.PORT, host: '0.0.0.0'});
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close();
    process.exit(0);
  })
}