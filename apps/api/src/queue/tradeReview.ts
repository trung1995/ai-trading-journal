import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { z } from 'zod';

export const TRADE_REVIEW_QUEUE = 'trade-review';

export const TradeReviewJob = z.object({
  entryId: z.uuid(),
  userId: z.uuid(),
  requestId: z.string().optional(),
  timeZone: z.string().max(64).optional(),
});
export type TradeReviewJob = z.infer<typeof TradeReviewJob>;

export type TradeReviewQueue = Queue<TradeReviewJob>;

export function createTradeReviewQueue(connection: Redis, name = TRADE_REVIEW_QUEUE): TradeReviewQueue {
  return new Queue<TradeReviewJob>(name, {
    connection,
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: 'custom' },
      removeOnComplete: { age: 24 * 3600, count: 1000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  });
}

export async function enqueueTradeReview(queue: TradeReviewQueue, data: TradeReviewJob) {
  const jobId = `review-v2-${data.entryId}`;
  const existing = await queue.getJob(jobId);
  if (existing && (await existing.isFailed())) {
    await existing.retry();
    return existing;
  }
  return queue.add('review', data, { jobId });
}