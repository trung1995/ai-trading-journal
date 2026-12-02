import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app';
import { sql } from '../db/client';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser, countEntries } from '../../test/db';

const trade = (instrument: string) => ({
  type: 'trade', instrument, direction: 'long', entry: 18450, stop: 18420, take: null, resultPoints: null, reason: null, emotion: null,
});

describe('diary isolation between users', () => {
  let app: FastifyInstance;
  let userA: string;
  let userB: string;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
    [userA, userB] = await Promise.all([createUser(), createUser()]);
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  async function postTrade(userId: string, instrument: string, extra: Record<string, string> = {}) {
    return app.inject({
      method: 'POST',
      url: '/api/diary',
      headers: { authorization: `Bearer ${await tokenFor(userId)}`, 'idempotency-key': crypto.randomUUID() },
      payload: { ...trade(instrument), ...extra },
    });
  }

  it('B sees only own entries in the feed', async () => {
    await postTrade(userA, 'A-ONLY');
    await postTrade(userB, 'B-ONLY');

    const res = await app.inject({
      method: 'GET',
      url: '/api/diary',
      headers: { authorization: `Bearer ${await tokenFor(userB)}` },
    });

    expect(res.statusCode).toBe(200);
    const instruments = res.json().entries.map((e: { instrument: string }) => e.instrument);
    expect(instruments).toEqual(['B-ONLY']);
  });

  it('userId in the body is ignored: the entry belongs to the token owner', async () => {
    const before = await countEntries(userA);

    const res = await postTrade(userB, 'IDOR', { userId: userA });

    expect(res.statusCode).toBe(201);
    expect(await countEntries(userA)).toBe(before);
  });
});