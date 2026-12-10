import pino from 'pino';
import { env } from './env';
import { createRedis } from './queue/connection';
import { createTradeReviewWorker } from './jobs/tradeReviewWorker';
import { reviewTrade } from './ai/tradeReview';
import { sql } from './db/client';
import { createKbIndexWorker } from './jobs/kbIndexWorker';
import { embedTexts } from './ai/embeddings';
import { rewriteTexts } from './ai/queryRewrite';
import { searchKb } from './db/kb';

const log = pino({ level: env.NODE_ENV === 'production' ? 'info' : 'debug' });
const connection = createRedis();
const worker = createTradeReviewWorker(connection, { 
  review: reviewTrade,
  embed: embedTexts,
  search: searchKb,
  rewrite: rewriteTexts, 
});
const kbWorker = createKbIndexWorker(connection, { embed: embedTexts });

worker.on('completed', (job, outcome) => {
  log.info({ jobId: job.id, requestId: job.data.requestId, outcome }, 'review job completed');
});
worker.on('failed', (job, err) => {
  log.warn({ jobId: job?.id, requestId: job?.data.requestId, attemptsMade: job?.attemptsMade, err: err.message }, 'review job failed');
});
kbWorker.on('completed', (job, outcome) => {
  log.info({ jobId: job.id, outcome }, 'kb index job completed');
});
kbWorker.on('failed', (job, err) => {
  log.warn({ jobId: job?.id, attemptsMade: job?.attemptsMade, err: err.message }, 'kb index job failed');
});

async function shutdown(signal: string) {
  log.info({ signal }, 'worker shutting down');
  await Promise.all([worker.close(), kbWorker.close()]);
  await connection.quit();
  await sql.end();
  process.exit(0);
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));

log.info('worker started');