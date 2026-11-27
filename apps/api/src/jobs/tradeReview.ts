import { UnrecoverableError } from 'bullmq';
import { getPlan } from '../db/plan';
import { getEntryForReview, getReview, saveReviewReady } from '../db/reviews';
import { TradeReviewJob } from '../queue/tradeReview';
import type { ReviewFn, ReviewResult } from '../ai/tradeReview';
import { isPermanentError } from './errors';
import { formatPlan } from '../ai/coachPrompt';

export type TradeReviewDeps = { review: ReviewFn };
export type TradeReviewOutcome = { status: 'reviewed' | 'already_ready' | 'entry_gone' };

export async function processTradeReview(raw: TradeReviewJob, deps: TradeReviewDeps): Promise<TradeReviewOutcome> {
  const { entryId, userId } = TradeReviewJob.parse(raw);

  const existing = await getReview(userId, entryId);
  if (existing?.status === 'ready') return { status: 'already_ready' };

  const entry = await getEntryForReview(userId, entryId);
  if (!entry || entry.type !== 'trade') return { status: 'entry_gone' };

  const plan = formatPlan(await getPlan(userId));

  let result: ReviewResult;
  try {
    result = await deps.review({ trade: JSON.stringify({ instrument: entry.instrument, ...entry.data }), plan });
  } catch (err) {
    if (err instanceof Error && isPermanentError(err)) throw new UnrecoverableError(err.message);
    throw err;
  }

  await saveReviewReady(userId, entryId, result);
  return { status: 'reviewed' };
}