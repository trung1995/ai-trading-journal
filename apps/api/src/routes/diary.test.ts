import { sql } from '../db/client';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app';

describe('GET /api/diary', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  it('rejects a request without a token with 401 in the unified error format', async () => {
    // Act
    const res = await app.inject({ method: 'GET', url: '/api/diary' });

    // Assert
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({
      error: {
        code: 'unauthorized',
        message: 'Sign-in required',
        requestId: expect.any(String),
      },
    });
    expect(res.headers['x-request-id']).toBe(res.json().error.requestId);
  });
});