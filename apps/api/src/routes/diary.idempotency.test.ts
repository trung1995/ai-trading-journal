import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app';
import { sql } from '../db/client';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser, countEntries } from '../../test/db';

const trade = (entry: number) => ({
  type: 'trade', instrument: 'DAX', direction: 'long', entry, stop: 18420, take: null, resultPoints: null, reason: null, emotion: null,
});

describe('POST /api/diary idempotency', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  async function post(userId: string, key: string | null, body: object) {
    return app.inject({
      method: 'POST',
      url: '/api/diary',
      headers: {
        authorization: `Bearer ${await tokenFor(userId)}`,
        ...(key ? { 'idempotency-key': key } : {}),
      },
      payload: body,
    });
  }

  it('returns the same entry with 200 on replay with the same key', async () => {
    const user = await createUser();

    const first = await post(user, 'k1', trade(18450));
    const second = await post(user, 'k1', trade(18450));

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(200);
    expect(second.json().id).toBe(first.json().id);
    expect(await countEntries(user)).toBe(1);
  });

  it('creates exactly one entry for parallel requests with the same key', async () => {
    const user = await createUser();

    const results = await Promise.all(Array.from({ length: 5 }, () => post(user, 'race', trade(18450))));

    expect(results.filter((r) => r.statusCode === 201)).toHaveLength(1);
    expect(results.filter((r) => r.statusCode === 200)).toHaveLength(4);
    expect(await countEntries(user)).toBe(1);
  });

  it('keeps the latest confirmed values on replay with an edited body', async () => {
    const user = await createUser();

    await post(user, 'edit', trade(18450));
    const replay = await post(user, 'edit', trade(18455));

    expect(replay.statusCode).toBe(200);
    expect(replay.json()).toMatchObject({ entry: 18455 });
    expect(await countEntries(user)).toBe(1);
  });

  it('rejects a request without Idempotency-Key', async () => {
    const user = await createUser();

    const res = await post(user, null, trade(18450));

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('validation_failed');
    expect(await countEntries(user)).toBe(0);
  });
});