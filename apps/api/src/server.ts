import { env } from './env';
import { buildApp } from './app';
import { sql } from './db/client';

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
    await sql.end();
    process.exit(0);
  })
}