import { UnrecoverableError, Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { KB_INDEX_QUEUE, type KbIndexJob } from '../queue/kbIndex';
import { processKbIndex, type KbIndexDeps, type KbIndexOutcome } from './kbIndex';
import { computeBackoff } from './tradeReviewWorker';
import { markKbFailed } from '../db/kb';

export function createKbIndexWorker(connection: Redis, deps: KbIndexDeps, name = KB_INDEX_QUEUE) {
  const worker = new Worker<KbIndexJob, KbIndexOutcome>(name, (job) => processKbIndex(job.data, deps), {
    connection,
    concurrency: 2,
    limiter: { max: 60, duration: 60_000 },
    settings: {
      backoffStrategy: (attemptsMade, _type, err) => computeBackoff(attemptsMade, err),
    },
  });

  worker.on('failed', async (job, err) => {
    if (!job) return;
    const final = err instanceof UnrecoverableError || job.attemptsMade >= (job.opts.attempts ?? 1);
    if (final) await markKbFailed(job.data.documentId, job.data.contentHash, err.message);
  });

  return worker;
}