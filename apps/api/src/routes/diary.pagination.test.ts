import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app';
import { sql } from '../db/client';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser } from '../../test/db';

describe('GET /api/diary pagination', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  it('pages through entries with the same occurredAt without losing or repeating any', async () => {
    const user = await createUser();
    const authorization = `Bearer ${await tokenFor(user)}`;
    const occurredAt = '2026-11-21T10:00:00.000Z';

    for (let i = 0; i < 50; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/diary',
        headers: { authorization, 'idempotency-key': `tie-${i}` },
        payload: { type: 'trade', instrument: 'TIE', direction: 'long', entry: 18450, stop: 18420, take: null, resultPoints: null, occurredAt, reason: null, emotion: null },
      });
    }

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const url = `/api/diary?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const res = await app.inject({ method: 'GET', url, headers: { authorization } });
      const page: { entries: { id: string }[]; nextCursor: string | null } = res.json();
      seen.push(...page.entries.map((e) => e.id));
      cursor = page.nextCursor;
      pages++;
    } while (cursor);

    expect(seen).toHaveLength(50);
    expect(new Set(seen).size).toBe(50);
    expect(pages).toBe(3);
  });

  it('rejects a malformed cursor with bad_request', async () => {
    const user = await createUser();

    const res = await app.inject({
      method: 'GET',
      url: '/api/diary?cursor=not-a-cursor',
      headers: { authorization: `Bearer ${await tokenFor(user)}` },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('bad_request');
  });
});