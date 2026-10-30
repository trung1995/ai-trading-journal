import type { FastifyPluginAsync } from 'fastify';
import { ChatRequest } from '@journal/shared';

export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.post('/api/chat', { bodyLimit: 256 * 1024 }, async (request, reply) => {
    const parsed = ChatRequest.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: 'invalid_request',
        issues: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
      })
    }

    request.log.info({ messages: parsed.data.messages.length }, 'chat request');

    return { ok: true, received: parsed.data.messages.length };
  });
}