import { tradeWarnings, type TradeFacts } from '@journal/shared';

export type TradeForReview = {
  instrument: string;
  direction: 'long' | 'short';
  entry: number;
  stop: number;
  take: number | null;
  resultPoints: number | null;
  reason: string | null;
  emotion: string | null;
};

// Removes floating-point noise such as 0.0015000000000000013.
const clean = (n: number): number => Number(n.toFixed(10));

// Arithmetic stays in code: models make confident mistakes with numbers.
export function computeTradeFacts(t: TradeForReview): TradeFacts {
  const stopDistance = clean(Math.abs(t.entry - t.stop));
  const riskReward =
    t.take === null || stopDistance === 0 ? null : Math.round((Math.abs(t.take - t.entry) / stopDistance) * 100) / 100;
  return { riskReward, stopDistance, warnings: tradeWarnings(t) };
}

// Two topics, two queries: one averaged vector would match neither setup nor psychology well.
export function tradeSearchTexts(t: TradeForReview): string[] {
  const texts: string[] = [];
  if (t.reason?.trim()) texts.push(`${t.direction} ${t.instrument}, entry reason: ${t.reason.trim()}`);
  if (t.emotion?.trim()) texts.push(`Emotion during the trade: ${t.emotion.trim()}`);
  if (texts.length === 0) texts.push(`${t.direction} ${t.instrument} trade`);
  return texts;
}