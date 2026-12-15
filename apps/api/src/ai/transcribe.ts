import OpenAI, { toFile } from 'openai';
import { env } from '../env';
import type { Locale } from '@journal/shared';
import { transcriptionCost } from '../cost';

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY, timeout: 30_000 });

export const TRANSCRIBE_MODEL = 'gpt-4o-transcribe';
export type TranscribeFn = typeof transcribe;

// Trading terms help the model with tickers and jargon in any language.
const HINT = 'A trader dictates a trading journal entry. Terms: DAX, EURUSD, BTC, long, short, stop, take-profit, points, breakout, setup.';

export type TranscribeOptions = {
  // Spoken language, when the trader set one. Without it the model detects the language itself.
  language?: Locale;
  model?: string;
};

export async function transcribe(audio: Blob, filename: string, { language, model = TRANSCRIBE_MODEL }: TranscribeOptions = {}) {
  const res = await openai.audio.transcriptions.create({
    file: await toFile(audio, filename),
    model,
    language,
    prompt: HINT,
  });

  const usage = (res as { usage?: Parameters<typeof transcriptionCost>[1] }).usage;
  return {
    text: normalizeTerms(res.text),
    model,
    usage,
    cost: transcriptionCost(model, usage),
  }
}

// Fixes for common mistakes in Russian speech: these patterns are data, not UI text.
const TERMS: [RegExp, string][] = [
  [/(?<!\p{L})дакс(?!\p{L})/giu, 'DAX'],
  [/(?<!\p{L})тек(?!\p{L})/giu, 'тейк'],
  [/(?<!\p{L})евро[\s-]?юсд(?!\p{L})/giu, 'EURUSD'],
];

export function normalizeTerms(text: string) {
  return TERMS.reduce((t, [re, to]) => t.replace(re, to), text);
}
