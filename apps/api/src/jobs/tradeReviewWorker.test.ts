import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { QueueEvents } from 'bullmq';
import type { Redis } from 'ioredis';
import { eq } from 'drizzle-orm';
import { db, sql } from '../db/client';
import { tradeReviews } from '../db/schema';
import { createRedis } from '../queue/connection';
import { createTradeReviewQueue, enqueueTradeReview, type TradeReviewQueue } from '../queue/tradeReview';
import { createTradeReviewWorker } from './tradeReviewWorker';
import type { TradeReviewDeps } from './tradeReview';
import type { ModelReview, ReviewFn } from '../ai/tradeReview';
import type { RewriteTextsFn } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { SearchFn } from '../mentor/retrieve';
import { createUser, createTrade } from '../../test/db';

const MODEL_REVIEW: ModelReview = { verdict: 'by_plan', summary: 'Followed the plan.', violations: [], advice: [] };

function fakeDeps(review: ReturnType<typeof vi.fn<ReviewFn>>): TradeReviewDeps {
  return {
    rewrite: vi.fn<RewriteTextsFn>(async (texts) => ({ queries: texts, costUsd: 0 })),
    embed: vi.fn<EmbedFn>(async (values) => ({ embeddings: values.map(() => [0.1]), tokens: values.length })),
    search: vi.fn<SearchFn>(async () => []),
    review,
  };
}

describe('trade review worker', () => {
  const name = `trade-review-test-${randomUUID()}`;
  let connection: Redis;
  let queue: TradeReviewQueue;
  let events: QueueEvents;

  beforeAll(async () => {
    connection = createRedis();
    queue = createTradeReviewQueue(connection, name);
    events = new QueueEvents(name, { connection: createRedis() });
    await events.waitUntilReady();
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await queue.close();
    await events.close();
    await connection.quit();
    await sql.end();
  });

  it('retries a failed job by itself and stores exactly one review', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    const review = vi
      .fn<ReviewFn>()
      .mockRejectedValueOnce(new Error('provider overloaded'))
      .mockResolvedValueOnce({ review: MODEL_REVIEW, model: 'test-model', costUsd: null });
    const worker = createTradeReviewWorker(createRedis(), fakeDeps(review), name);

    try {
      const job = await enqueueTradeReview(queue, { entryId, userId: user });
      await job.waitUntilFinished(events, 15_000);
    } finally {
      await worker.close();
    }

    expect(review).toHaveBeenCalledTimes(2);
    const rows = await db.select().from(tradeReviews).where(eq(tradeReviews.entryId, entryId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'ready', content: { version: 2, verdict: 'by_plan' } });
  }, 20_000);
});