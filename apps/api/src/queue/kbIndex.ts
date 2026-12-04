import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { z } from 'zod';

export const KB_INDEX_QUEUE = 'kb-index';

export const KbIndexJob = z.object({
  documentId: z.uuid(),
  contentHash: z.string().length(64), // sha256 in hex
});
export type KbIndexJob = z.infer<typeof KbIndexJob>;
export type KbIndexQueue = Queue<KbIndexJob>;

export function createKbIndexQueue(connection: Redis, name = KB_INDEX_QUEUE): KbIndexQueue {
  return new Queue<KbIndexJob>(name, {
    connection,
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: 'custom' },
      removeOnComplete: { age: 24 * 3600, count: 1000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  });
}

// One job per document version: the same content is never indexed twice, a new version gets its own job.
export async function enqueueKbIndex(queue: KbIndexQueue, data: KbIndexJob) {
  const jobId = `kb-${data.documentId}-${data.contentHash.slice(0, 16)}`;
  const existing = await queue.getJob(jobId);
  if (existing && (await existing.isFailed())) {
    await existing.retry();
    return existing;
  }
  return queue.add('index', data, { jobId });
}