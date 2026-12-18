import { z } from 'zod';
import { SECTION_KEYS } from './domain';
import { Citation } from './mentor';

export const TRADE_VERDICTS = ['by_plan', 'violation', 'unclear'] as const;
export type TradeVerdict = (typeof TRADE_VERDICTS)[number];

// A violation always points to a rule from the trader's own plan, quoted verbatim by the server.
export const Violation = z.object({
  explanation: z.string(),
  sectionKey: z.enum(SECTION_KEYS),
  planQuote: z.string(),
});
export type Violation = z.infer<typeof Violation>;

// The trade's day as of the moment of the trade: later trades do not count.
export const DayFacts = z.object({
  date: z.string(), // trader's local date, YYYY-MM-DD
  tradeNumber: z.number().int(), // 1-based, this trade included
  pointsBefore: z.number(), // sum of results earlier that day
  instruments: z.number().int(), // distinct instruments that day; > 1 means points are mixed
});
export type DayFacts = z.infer<typeof DayFacts>;

// Advice comes from the knowledge base; it never changes the verdict.
export const Advice = z.object({
  text: z.string(),
  citations: z.array(Citation),
});
export type Advice = z.infer<typeof Advice>;

// Facts are computed by code, not by the model.
export const TradeFacts = z.object({
  riskReward: z.number().nullable(), // null when there is no take-profit
  stopDistance: z.number(),
  warnings: z.array(z.string()),
  day: DayFacts.optional(), // absent in reviews stored before day stats existed
});
export type TradeFacts = z.infer<typeof TradeFacts>;

export const TradeReview = z.object({
  version: z.literal(2),
  verdict: z.enum(TRADE_VERDICTS),
  summary: z.string(),
  violations: z.array(Violation),
  advice: z.array(Advice).max(3),
  facts: TradeFacts,
});
export type TradeReview = z.infer<typeof TradeReview>;

// What the diary list needs from a ready review: no text, just the verdict and how many rules were broken.
export const ReviewSummary = z.object({
  verdict: z.enum(TRADE_VERDICTS),
  violations: z.number().int().nonnegative(),
});
export type ReviewSummary = z.infer<typeof ReviewSummary>;

// Reviews stored before version 2 have a different shape and must be regenerated.
export function isCurrentReview(content: unknown): content is TradeReview {
  return TradeReview.safeParse(content).success;
}