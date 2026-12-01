import { describe, it, expect, afterAll, vi } from 'vitest';
import { UnrecoverableError } from 'bullmq';
import { APICallError } from 'ai';
import { eq } from 'drizzle-orm';
import { db, sql } from '../db/client';
import { tradeReviews } from '../db/schema';
import { processTradeReview } from './tradeReview';
import type { ReviewFn, ReviewResult } from '../ai/tradeReview';
import { createUser, createTrade } from '../../test/db';

const ok: ReviewResult = {
  content: { verdict: 'violation', summary: 'Вход до закрытия свечи', improvements: ['Ждать закрытия M15'] },
  model: 'test-model',
  costUsd: 0.001,
};

const reviewsOf = (entryId: string) => db.select().from(tradeReviews).where(eq(tradeReviews.entryId, entryId));

describe('processTradeReview', () => {
  afterAll(async () => {
    await sql.end();
  });

  it('saves a ready review', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    const review = vi.fn<ReviewFn>().mockResolvedValue(ok);

    const outcome = await processTradeReview({ entryId, userId: user }, { review });

    expect(outcome).toEqual({ status: 'reviewed' });
    const rows = await reviewsOf(entryId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'ready', content: ok.content });
  });

  it('a repeated run neither duplicates the review nor pays for the model again', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    const review = vi.fn<ReviewFn>().mockResolvedValue(ok);

    await processTradeReview({ entryId, userId: user }, { review });
    const second = await processTradeReview({ entryId, userId: user }, { review });

    expect(second).toEqual({ status: 'already_ready' });
    expect(review).toHaveBeenCalledTimes(1);
    expect(await reviewsOf(entryId)).toHaveLength(1);
  });

  it('turns a permanent provider error into UnrecoverableError', async () => {
    const user = await createUser();
    const entryId = await createTrade(user);
    const unauthorized = new APICallError({ message: 'invalid x-api-key', url: 'https://api.anthropic.com', requestBodyValues: {}, statusCode: 401 });
    const review = vi.fn<ReviewFn>().mockRejectedValue(unauthorized);

    await expect(processTradeReview({ entryId, userId: user }, { review })).rejects.toBeInstanceOf(UnrecoverableError);
  });

  it('skips an entry that was deleted while the job was waiting', async () => {
    const user = await createUser();
    const review = vi.fn<ReviewFn>();

    const outcome = await processTradeReview({ entryId: crypto.randomUUID(), userId: user }, { review });

    expect(outcome).toEqual({ status: 'entry_gone' });
    expect(review).not.toHaveBeenCalled();
  });
});