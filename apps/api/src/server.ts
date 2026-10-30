import Fastify from 'fastify';
import { SHARED_OK } from '@journal/shared';

const app = Fastify({ logger: true });
app.get('/health', async () => ({ ok: true, shared: SHARED_OK }));
await app.listen({ port: 4000 })