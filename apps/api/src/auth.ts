import { createRemoteJWKSet, jwtVerify, JWTVerifyGetKey } from "jose";
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { env } from './env';
import { AppError } from "./errors";

const issuer = `${env.SUPABASE_URL}/auth/v1`;
type TokenOptions = { expiresIn?: string | number; audience?: string; signWith?: CryptoKey };

export const supabaseJwks: JWTVerifyGetKey = createRemoteJWKSet(
  new URL(`${issuer}/.well-known/jwks.json`),
  { timeoutDuration: 5000 },
);

export function makeRequireUser(jwks: JWTVerifyGetKey) {
  return async function requireUser(request: FastifyRequest) {
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new AppError(401, 'unauthorized', 'Sign-in required');

    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' });
      request.userId = z.uuid().parse(payload.sub);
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