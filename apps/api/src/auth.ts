import { createRemoteJWKSet, jwtVerify, JWTVerifyGetKey } from "jose";
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { env } from './env';
import { AppError } from "./errors";

const issuer = `${env.SUPABASE_URL}/auth/v1`;

export const supabaseJwks: JWTVerifyGetKey = createRemoteJWKSet(
  new URL(`${issuer}/.well-known/jwks.json`),
  { timeoutDuration: 5000 },
);

const Claims = z.object({
  sub: z.uuid(),
  is_anonymous: z.boolean().optional(),
  user_metadata: z.object({ invite_code: z.string().optional() }).optional(),
});

export function makeRequireUser(jwks: JWTVerifyGetKey) {
  return async function requireUser(request: FastifyRequest) {
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new AppError(401, 'unauthorized', 'Sign-in required');

    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' });
      const claims = Claims.parse(payload);
      request.userId = claims.sub;
      request.inviteCode = claims.user_metadata?.invite_code ?? null;
      request.isAnonymous = claims.is_anonymous ?? false;
    } catch (error) {
      const code = (error as { code?: string }).code;

      if (code === 'ERR_JWKS_TIMEOUT') {
        request.log.error({ error }, 'jwks unavailable');
        throw new AppError(503, 'unavailable', 'Service temporarily unavailable');
      }

      request.log.debug({ reason: code ?? (error as Error).name }, 'auth failed');
      throw new AppError(401, 'unauthorized', 'Sign-in required');
    }
  }
}