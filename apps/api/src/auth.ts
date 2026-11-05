import { createRemoteJWKSet, jwtVerify } from "jose";
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { env } from './env';

const issuer = `${env.SUPABASE_URL}/auth/v1`;
const JWKS = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), {
  timeoutDuration: 5000,
});

export async function requireUser(request: FastifyRequest, reply: FastifyReply) {
  const header = request.headers.authorization;
  const token = header?.startsWith('Bearer') ? header.slice(7) : null;
  if (!token) return reply.code(401).send({ error: 'unauthorized'});

  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer, audience: 'authenticated'});
    request.userId = z.uuid().parse(payload.sub);
  } catch (error) {
    const code = (error as { code?: string }).code;

    if (code === 'ERR_JWKS_TIMEOUT') {
      request.log.error({ error}, 'jwks unavailable');
      return reply.code(503).send({ error: 'auth_unavailable'});
    }

    request.log.debug({ reason: code ?? (error as Error).name }, 'auth failed');
    return reply.code(401).send({ error: 'unauthorized' });
  }
}