import { UnrecoverableError } from 'bullmq';
import { isCurrentReview, type DiaryEntryData } from '@journal/shared';
import { getPlan } from '../db/plan';
import { getEntryForReview, getReview, saveReviewReady } from '../db/reviews';
import { TradeReviewJob } from '../queue/tradeReview';
import type { SectionText } from '../ai/queryRewrite';
import { buildTradeReview, type ReviewTradeDeps } from '../mentor/reviewTrade';
import { isPermanentError } from './errors';
import { getTradeStats, localDate } from '../db/stats';
import { safeTimeZone } from '../timeZone';
import { computeDayFacts, type TradeForReview } from '../mentor/tradeContext';
import { chargeSafely } from '../usage';

export type TradeReviewDeps = ReviewTradeDeps;

export type TradeReviewOutcome =
  | { status: 'reviewed'; rewritten: boolean; invalidSourceIds: string[] }
  | { status: 'already_ready' }
  | { status: 'entry_gone' };

// Old rows may lack reason/emotion or hold the string "null" written by the model before day 18.
const text = (value: string | null | undefined): string | null =>
  value && value.trim() !== '' && value !== 'null' ? value : null;

function toTradeForReview(
  instrument: string | null,
  resultPoints: string | null,
  data: DiaryEntryData,
): TradeForReview | null {
  if (instrument === null || !('direction' in data)) return null;
  return {
    instrument,
    direction: data.direction,
    entry: data.entry,
    stop: data.stop,
    take: data.take,
    resultPoints: resultPoints === null ? null : Number(resultPoints),
    reason: text(data.reason),
    emotion: text(data.emotion),
  };
}

export async function processTradeReview(raw: TradeReviewJob, deps: TradeReviewDeps): Promise<TradeReviewOutcome> {
  const { entryId, userId, timeZone: requestTimeZone } = TradeReviewJob.parse(raw);
  const timeZone = safeTimeZone(requestTimeZone);

  const existing = await getReview(userId, entryId);
  if (existing?.status === 'ready' && isCurrentReview(existing.content)) return { status: 'already_ready' };

  const entry = await getEntryForReview(userId, entryId);
  const trade = entry?.type === 'trade' ? toTradeForReview(entry.instrument, entry.resultPoints, entry.data) : null;
  if (!trade) return { status: 'entry_gone' };

  const plan: SectionText[] = (await getPlan(userId)).flatMap((row) => {
    const value = row.content?.text.trim() ?? '';
    return value === '' ? [] : [{ sectionKey: row.sectionKey, text: value }];
  });

  // The day as of the trade: a review requested in the evening must not count later trades.
  const at = entry.occurredAt;
  const dayStats = await getTradeStats(userId, { period: 'today', timeZone, now: at, until: at });
  const day = computeDayFacts(localDate(at, timeZone, 0), dayStats, trade.resultPoints);

  try {
    const result = await buildTradeReview(trade, plan, deps, day);
    await saveReviewReady(userId, entryId, {
      content: result.review,
      model: result.model,
      costUsd: result.llmCostUsd,
    });
    await chargeSafely(userId, 'review', result.model, result.llmCostUsd, console);
    return { status: 'reviewed', rewritten: result.rewritten, invalidSourceIds: result.invalidSourceIds };
  } catch (err) {
    if (err instanceof Error && isPermanentError(err)) throw new UnrecoverableError(err.message);
    throw err;
  }
}