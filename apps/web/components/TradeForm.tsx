import { TradeToolInput, tradeWarnings } from '@journal/shared';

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

export const NUM_FIELDS = [
  ['entry', 'Вход'],
  ['stop', 'Стоп'],
  ['take', 'Тейк'],
  ['resultPoints', 'Результат, п.']
] as const satisfies readonly (readonly [keyof TradeForm, string])[];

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