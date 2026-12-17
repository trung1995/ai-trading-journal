import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { and, asc, eq } from 'drizzle-orm';
import { isCurrentReview, UsageSummary } from '@journal/shared';
import { buildApp } from '../app';
import { db, sql } from '../db/client';
import { diaryEntries, planSections, tradeReviews } from '../db/schema';
import { DEMO_BUDGET_MICRO_USD } from '../demo/limits';
import { DEMO_PLAN } from '../demo/seed';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser } from '../../test/db';

describe('demo sandbox', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  const usage = async (userId: string) =>
    app.inject({ method: 'GET', url: '/api/usage', headers: { authorization: `Bearer ${await tokenFor(userId, { anonymous: true })}` } });

  const trades = (userId: string) =>
    db.select().from(diaryEntries).where(eq(diaryEntries.userId, userId)).orderBy(asc(diaryEntries.occurredAt));

  it('gives an anonymous visitor a seeded sandbox with a small budget', async () => {
    const user = await createUser({ activated: false });

    const res = await usage(user);

    expect(res.statusCode).toBe(200);
    expect(UsageSummary.parse(res.json())).toEqual({ spentMicroUsd: 0, limitMicroUsd: DEMO_BUDGET_MICRO_USD });
    expect(await db.select().from(planSections).where(eq(planSections.userId, user))).toHaveLength(6);
    expect(await trades(user)).toHaveLength(10);

    const reviews = await db.select().from(tradeReviews).where(eq(tradeReviews.userId, user));
    expect(reviews).toHaveLength(10);
    for (const review of reviews) {
      expect(review.status).toBe('ready');
      expect(isCurrentReview(review.content)).toBe(true);
    }
  });

  it('seeds once when the first requests arrive together', async () => {
    const user = await createUser({ activated: false });

    const results = await Promise.all([usage(user), usage(user), usage(user)]);

    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    expect(await trades(user)).toHaveLength(10);
  });

  it('dates the trades relative to now: two of them today, none in the future', async () => {
    const user = await createUser({ activated: false });
    await usage(user);

    const now = Date.now();
    const all = await trades(user);
    const lastFourHours = all.filter((e) => now - e.occurredAt.getTime() < 4 * 60 * 60 * 1000);

    expect(lastFourHours).toHaveLength(2);
    expect(all.every((e) => e.occurredAt.getTime() < now)).toBe(true);
  });

  it('counts day facts and quotes the plan, as a real review does', async () => {
    const user = await createUser({ activated: false });
    await usage(user);

    // The third trade of its day, entered at −50 points: the daily stop rule.
    const [row] = await db
      .select({ content: tradeReviews.content })
      .from(tradeReviews)
      .innerJoin(diaryEntries, eq(diaryEntries.id, tradeReviews.entryId))
      .where(and(eq(tradeReviews.userId, user), eq(diaryEntries.instrument, 'DAX'), eq(diaryEntries.resultPoints, '-20')))
      .orderBy(asc(diaryEntries.occurredAt));
    const content = row?.content;
    if (!isCurrentReview(content)) throw new Error('expected a current review');

    expect(content.facts.day).toMatchObject({ tradeNumber: 2, pointsBefore: -30 });
    expect(content.violations.map((v) => v.planQuote)).toContain(DEMO_PLAN.psychology);
  });
});