import type { FastifyReply } from 'fastify';
import type { ZodError } from 'zod';

export function badRequest(reply: FastifyReply, error: ZodError) {
  return reply.code(400).send({
    error: 'invalid_request',
    issues: error.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
  })
}