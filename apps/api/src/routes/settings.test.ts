import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app';
import { sql } from '../db/client';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser } from '../../test/db';

describe('/api/settings', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  async function as(userId: string) {
    const headers = { authorization: `Bearer ${await tokenFor(userId)}` };
    return {
      get: () => app.inject({ method: 'GET', url: '/api/settings', headers }),
      patch: (payload: object) => app.inject({ method: 'PATCH', url: '/api/settings', headers, payload }),
    };
  }

  it('gives a new user English and an automatic coach language', async () => {
    const client = await as(await createUser());

    const res = await client.get();

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ locale: 'en', coachLanguage: 'auto' });
  });

  it('saves a change and keeps the fields that were not sent', async () => {
    const client = await as(await createUser());

    await client.patch({ coachLanguage: 'ru' });
    const res = await client.patch({ locale: 'uk' });

    expect(res.json()).toEqual({ locale: 'uk', coachLanguage: 'ru' });
    expect((await client.get()).json()).toEqual({ locale: 'uk', coachLanguage: 'ru' });
  });

  it('rejects an unknown language and an empty patch', async () => {
    const client = await as(await createUser());

    const unknown = await client.patch({ locale: 'de' });
    const empty = await client.patch({});

    expect(unknown.statusCode).toBe(400);
    expect(unknown.json().error.code).toBe('validation_failed');
    expect(empty.statusCode).toBe(400);
  });

  it("never changes another user's settings", async () => {
    const [a, b] = await Promise.all([as(await createUser()), as(await createUser())]);

    await a.patch({ locale: 'ru' });

    expect((await b.get()).json()).toEqual({ locale: 'en', coachLanguage: 'auto' });
  });

  it('requires a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/settings' });

    expect(res.statusCode).toBe(401);
  });
});
