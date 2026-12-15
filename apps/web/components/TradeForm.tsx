import { TradeToolInput } from '@journal/shared';
import type { Messages } from '@/lib/i18n/en';

export type TradeForm = {
  instrument: string;
  direction: 'long' | 'short';
  entry: string;
  stop: string;
  take: string;
  resultPoints: string;
  reason: string;
  emotion: string;
};

// Numeric fields and the key of their label in messages.trade.
export const NUM_FIELDS = [
  ['entry', 'entry'],
  ['stop', 'stop'],
  ['take', 'take'],
  ['resultPoints', 'result'],
] as const satisfies readonly (readonly [keyof TradeForm, keyof Messages['trade']])[];

export function toForm(t: TradeToolInput): TradeForm {
  return {
    instrument: t.instrument,
    direction: t.direction,
    entry: String(t.entry),
    stop: String(t.stop),
    take: t.take === null ? '' : String(t.take),
    resultPoints: t.resultPoints === null ? '' : String(t.resultPoints),
    reason: t.reason ?? '',
    emotion: t.emotion ?? '',
  };
}

const num = (s: string) => (s.trim() === '' ? null : Number(s));

export function fromForm(f: TradeForm) {
  return TradeToolInput.safeParse({
    instrument: f.instrument,
    direction: f.direction,
    entry: num(f.entry),
    stop: num(f.stop),
    take: num(f.take),
    resultPoints: num(f.resultPoints),
    reason: f.reason.trim() || null,
    emotion: f.emotion.trim() || null,
  });
}