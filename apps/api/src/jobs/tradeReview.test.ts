import { describe, it, expect, afterAll, vi } from 'vitest';
import { UnrecoverableError } from 'bullmq';
import { APICallError } from 'ai';
import { eq } from 'drizzle-orm';
import { db, sql } from '../db/client';
import { tradeReviews } from '../db/schema';
import { processTradeReview, type TradeReviewDeps } from './tradeReview';
import type { ModelReview, ReviewFn } from '../ai/tradeReview';
import type { RewriteTextsFn } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { SearchFn } from '../mentor/retrieve';
import { createUser, createTrade } from '../../test/db';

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
});