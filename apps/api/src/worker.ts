import pino from 'pino';
import { env } from './env';
import { createRedis } from './queue/connection';
import { createTradeReviewWorker } from './jobs/tradeReviewWorker';
import { reviewTrade } from './ai/tradeReview';
import { sql } from './db/client';

const log = pino({ level: env.NODE_ENV === 'production' ? 'info' : 'debug' });
const connection = createRedis();
const worker = createTradeReviewWorker(connection, { review: reviewTrade });

worker.on('completed', (job, outcome) => {
  log.info({ jobId: job.id, requestId: job.data.requestId, outcome }, 'review job completed');
});
worker.on('failed', (job, err) => {
  log.warn({ jobId: job?.id, requestId: job?.data.requestId, attemptsMade: job?.attemptsMade, err: err.message }, 'review job failed');
});

async function shutdown(signal: string) {
  log.info({ signal }, 'worker shutting down');
  await worker.close();
  await connection.quit();
  await sql.end();
  process.exit(0);
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));

log.info('trade-review worker started');