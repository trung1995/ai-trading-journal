import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ReviewSummary, type TradeReview } from '@journal/shared';
import { buildApp } from '../app';
import { sql } from '../db/client';
import { saveReviewReady } from '../db/reviews';
import { testJwks, tokenFor } from '../../test/auth';
import { createTrade, createUser } from '../../test/db';

const REVIEW: TradeReview = {
  version: 2,
  verdict: 'violation',
  summary: 'Risk-reward below the plan.',
  violations: [{ explanation: 'R:R is 1:1.', sectionKey: 'risk', planQuote: 'Risk-reward at least 1:2.' }],
  advice: [],
  facts: { riskReward: 1, stopDistance: 30, warnings: [] },
};

const ListResponse = z.object({
  entries: z.array(z.object({ id: z.string(), review: ReviewSummary.nullable().optional() })),
});

describe('GET /api/diary with review summaries', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  it('shows the verdict and the violation count of a ready review on its trade', async () => {
    const user = await createUser();
    const reviewed = await createTrade(user);
    const plain = await createTrade(user);
    await saveReviewReady(user, reviewed, { content: REVIEW, model: 'test', costUsd: null });

    const res = await app.inject({
      method: 'GET',
      url: '/api/diary',
      headers: { authorization: `Bearer ${await tokenFor(user)}` },
    });

    expect(res.statusCode).toBe(200);
    const byId = new Map(ListResponse.parse(res.json()).entries.map((e) => [e.id, e.review]));
    expect(byId.get(reviewed)).toEqual({ verdict: 'violation', violations: 1 });
    expect(byId.get(plain)).toBeNull();
  });
});