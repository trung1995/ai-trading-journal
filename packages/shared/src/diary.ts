import { z } from 'zod';
import { SECTION_KEYS } from './domain';

const base = {
  // ISO string, not z.date(): this schema is also an AI tool input, and Date has no JSON Schema form.
  occurredAt: z.iso.datetime({ offset: true }).optional()
    .describe('ISO 8601 date-time with offset. Omit unless the trader states the time explicitly')
};

const PreSession = z.object({
  type: z.literal('pre_session'), ...base,
  mood: z.string().max(200),
  plan: z.string().max(2000),
  levels: z.array(z.number()).max(20),
});

const Trade = z.object({
  type: z.literal('trade'), ...base,
  instrument: z.string().min(1).max(20).describe('Ticker as the trader said it, e.g. DAX, EURUSD'),
  direction: z.enum(['long', 'short']),
  entry: z.number().describe('Entry price. If the trader corrected themselves, the final value'),
  stop: z.number().describe('Stop-loss price'),
  take: z.number().nullable().describe('Take-profit price. null if not mentioned - never guess'),
  resultPoints: z.number().nullable().describe('Result in points, negative for a loss. null if not mentioned or the trade is open'),
  reason: z.string().max(1000).nullable().describe('Why the trader entered, in their words. JSON null if not mentioned, never the string "null"'),
  emotion: z.string().max(100).nullable().describe('How the trader felt, one or two words. JSON null if not mentioned, never the string "null"'),
});

const PostSession = z.object({
  type: z.literal('post_session'), ...base,
  summary: z.string().max(2000),
  violations: z.array(z.string().max(200)).max(20)
})

export const TradeToolInput = Trade.omit({ type: true, occurredAt: true });
export const PreSessionToolInput = PreSession.omit({ type: true, occurredAt: true });
export const PostSessionToolInput = PostSession.omit({ type: true, occurredAt: true });

export type TradeToolInput = z.infer<typeof TradeToolInput>;
export type PreSessionToolInput = z.infer<typeof PreSessionToolInput>;
export type PostSessionToolInput = z.infer<typeof PostSessionToolInput>;

export const UpdatePlanInput = z.object({
  sectionKey: z.enum(SECTION_KEYS).describe('Which plan section to change'),
  text: z.string().min(1).max(5000).describe(
    'The FULL new text of the section: keep the trader\'s existing rules and apply the change. Not a diff.'
  )
});
export type UpdatePlanInput = z.infer<typeof UpdatePlanInput>;

// Warnings are codes, not text: the web shows them in the user's language, prompts in English.
export const TRADE_WARNINGS = ['stop_wrong_side', 'take_wrong_side'] as const;
export type TradeWarning = (typeof TRADE_WARNINGS)[number];

// Stored reviews made before warnings were codes hold Russian sentences instead.
export function isTradeWarning(value: string): value is TradeWarning {
  return TRADE_WARNINGS.some((w) => w === value);
}

export function tradeWarnings(t: { direction: 'long' | 'short'; entry: number; stop: number; take: number | null }): TradeWarning[] {
  const w: TradeWarning[] = [];
  const long = t.direction === 'long';
  if (long ? t.stop >= t.entry : t.stop <= t.entry) w.push('stop_wrong_side');
  if (t.take !== null && (long ? t.take <= t.entry : t.take >= t.entry)) w.push('take_wrong_side');
  return w;
}

export type TradeData = Omit<TradeToolInput, 'instrument' | 'resultPoints'>;
export type DiaryEntryData = TradeData | PreSessionToolInput | PostSessionToolInput;

export const DiaryEntryInput = z.discriminatedUnion('type', [PreSession, Trade, PostSession]);
export type DiaryEntryInput = z.infer<typeof DiaryEntryInput>;

export const PlanSectionInput = z.object({ text: z.string().max(5000) });
export type PlanSectionInput = z.infer<typeof PlanSectionInput>;