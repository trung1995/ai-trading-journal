import { UnrecoverableError, Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { TRADE_REVIEW_QUEUE, type TradeReviewJob } from '../queue/tradeReview';
import { processTradeReview, type TradeReviewDeps, type TradeReviewOutcome } from './tradeReview';
import { retryAfterMs } from './errors';
import { markReviewFailed } from '../db/reviews';

export function computeBackoff(attemptsMade: number, err?: Error): number {
  const fromHeader = err ? retryAfterMs(err) : null;
  if (fromHeader !== null) return fromHeader + Math.random() * 1000;

  const exp = Math.min(2000 * 2 ** (attemptsMade - 1), 60_000);
  return exp / 2 + Math.random() * (exp / 2);
}

export function createTradeReviewWorker(connection: Redis, deps: TradeReviewDeps, name = TRADE_REVIEW_QUEUE) {
  const worker = new Worker<TradeReviewJob, TradeReviewOutcome>(
    name,
    (job) => processTradeReview(job.data, deps),
    {
      connection,
      concurrency: 5,
      limiter: { max: 40, duration: 60_000 },
      settings: {
        backoffStrategy: (attemptsMade, _type, err) => computeBackoff(attemptsMade, err),
      },
    },
  );

  worker.on('failed', async (job, err) => {
    if (!job) return;
    const final = err instanceof UnrecoverableError || job.attemptsMade >= (job.opts.attempts ?? 1);
    if (final) await markReviewFailed(job.data.entryId, 'Не удалось сделать разбор');
  });

  return worker;
}