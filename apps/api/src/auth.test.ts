import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { generateKeyPair } from 'jose';
import { buildApp } from './app';
import { sql } from './db/client';
import { testJwks, tokenFor } from '../test/auth';
import { createUser } from '../test/db';

describe('requireUser', () => {
  let app: FastifyInstance;
  let userId: string;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
    userId = await createUser();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  const getDiary = (authorization: string) =>
    app.inject({ method: 'GET', url: '/api/diary', headers: { authorization } });

  it('accepts a valid token', async () => {
    const res = await getDiary(`Bearer ${await tokenFor(userId)}`);
    expect(res.statusCode).toBe(200);
  });

  it.each([
    ['expired', () => tokenFor(userId, { expiresIn: Math.floor(Date.now() / 1000) - 60 })],
    ['issued for another audience', () => tokenFor(userId, { audience: 'anon' })],
    ['signed by another key', async () => tokenFor(userId, { signWith: (await generateKeyPair('ES256')).privateKey })],
  ])('rejects a token that is %s', async (_name, makeToken) => {
    const res = await getDiary(`Bearer ${await makeToken()}`);
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('unauthorized');
  });

  it('rejects a token without the Bearer prefix', async () => {
    const res = await getDiary(await tokenFor(userId));
    expect(res.statusCode).toBe(401);
  });
});