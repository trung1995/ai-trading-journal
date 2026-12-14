import { describe, it, expect, afterAll, vi } from 'vitest';
import { UnrecoverableError } from 'bullmq';
import { APICallError } from 'ai';
import { eq } from 'drizzle-orm';
import { db, sql } from '../db/client';
import { processTradeReview, type TradeReviewDeps } from './tradeReview';
import type { ModelReview, ReviewFn } from '../ai/tradeReview';
import type { RewriteTextsFn } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { SearchFn } from '../mentor/retrieve';
import { createUser, createTrade } from '../../test/db';
import { diaryEntries, tradeReviews } from '../db/schema';

const MODEL_REVIEW: ModelReview = {
  verdict: 'unclear',
  summary: 'Not enough rules in the plan.',
  violations: [],
  advice: [],
};

const okReview = () =>
  vi.fn<ReviewFn>().mockResolvedValue({ review: MODEL_REVIEW, model: 'test-model', costUsd: 0.001 });

// No network and no money: rewriting echoes the texts, search finds nothing, the model is a mock.
function fakeDeps(review: ReturnType<typeof okReview> = okReview()): TradeReviewDeps {
  return {
    rewrite: vi.fn<RewriteTextsFn>(async (texts) => ({ queries: texts, costUsd: 0 })),
    embed: vi.fn<EmbedFn>(async (values) => ({ embeddings: values.map(() => [0.1]), tokens: values.length })),
    search: vi.fn<SearchFn>(async () => []),
    review,
  };
}

const reviewsOf = (entryId: string) => db.select().from(tradeReviews).where(eq(tradeReviews.entryId, entryId));

describe('processTradeReview', () => {
  afterAll(async () => {
    await sql.end();
  });

  it('saves a ready review in the version 2 format', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);

    const outcome = await processTradeReview({ entryId, userId: user }, fakeDeps());

    expect(outcome).toEqual({ status: 'reviewed', rewritten: true, invalidSourceIds: [] });
    const rows = await reviewsOf(entryId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      status: 'ready',
      content: { version: 2, verdict: 'unclear', facts: { riskReward: null, stopDistance: 30 } },
    });
  });

  it('a repeated run neither duplicates the review nor pays for the model again', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    const deps = fakeDeps();

    await processTradeReview({ entryId, userId: user }, deps);
    const second = await processTradeReview({ entryId, userId: user }, deps);

    expect(second).toEqual({ status: 'already_ready' });
    expect(deps.review).toHaveBeenCalledTimes(1);
    expect(await reviewsOf(entryId)).toHaveLength(1);
  });

  it('regenerates a review stored in the old format', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    await db.insert(tradeReviews).values({
      entryId,
      userId: user,
      status: 'ready',
      content: { verdict: 'by_plan', summary: 'old', improvements: [] },
    });
    const deps = fakeDeps();

    const outcome = await processTradeReview({ entryId, userId: user }, deps);

    expect(outcome.status).toBe('reviewed');
    expect(deps.review).toHaveBeenCalledTimes(1);
    const [row] = await reviewsOf(entryId);
    expect(row?.content).toMatchObject({ version: 2 });
  });

  it('turns a permanent provider error into UnrecoverableError', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    const unauthorized = new APICallError({
      message: 'invalid x-api-key',
      url: 'https://api.anthropic.com',
      requestBodyValues: {},
      statusCode: 401,
    });
    const review = vi.fn<ReviewFn>().mockRejectedValue(unauthorized);

    await expect(processTradeReview({ entryId, userId: user }, fakeDeps(review))).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
  });

  it('skips an entry that was deleted while the job was waiting', async () => {
    const user = await createUser();
    const deps = fakeDeps();

    const outcome = await processTradeReview({ entryId: crypto.randomUUID(), userId: user }, deps);

    expect(outcome).toEqual({ status: 'entry_gone' });
    expect(deps.review).not.toHaveBeenCalled();
  });

  it("gives the model the trade's day as of the trade, in the trader's time zone", async () => {
    const user = await createUser();
    const add = async (at: string, result: number) => {
      const [row] = await db
        .insert(diaryEntries)
        .values({
          userId: user,
          type: 'trade',
          instrument: 'DAX',
          occurredAt: new Date(at),
          resultPoints: String(result),
          data: { direction: 'long', entry: 18450, stop: 18420, take: null, reason: null, emotion: null },
        })
        .returning({ id: diaryEntries.id });
      if (!row) throw new Error('trade not created');
      return row.id;
    };

    await add('2026-12-10T22:30:00Z', -20); // 00:30 Dec 11 in Kyiv: same local day, but Dec 10 in UTC
    await add('2026-12-11T08:00:00Z', -30);
    await add('2026-12-11T09:00:00Z', -30);
    const entryId = await add('2026-12-11T10:00:00Z', 10); // the reviewed trade
    await add('2026-12-11T11:00:00Z', 50); // later the same day: must not count

    const review = okReview();
    await processTradeReview({ entryId, userId: user, timeZone: 'Europe/Kyiv' }, fakeDeps(review));

    expect(review.mock.calls[0]?.[0].facts.day).toEqual({
      date: '2026-12-11',
      tradeNumber: 4, // 00:30, 08:00, 09:00 and this one
      pointsBefore: -80, // -20 - 30 - 30; this trade's +10 and the later +50 excluded
      instruments: 1,
    });
  });
});