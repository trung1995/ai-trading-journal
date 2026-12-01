import OpenAI, { toFile } from 'openai';
import { env } from '../env';
import { transcriptionCost } from '../cost';

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY, timeout: 30_000 });

export const TRANSCRIBE_MODEL = 'gpt-4o-transcribe';
export type TranscribeFn = typeof transcribe;

const HINT = 'Трейдер диктует запись торгового дневника. Термины: DAX, EURUSD, лонг, шорт, стоп, тейк, пункты, пробой, сетап.'

export async function transcribe(audio: Blob, filename: string, model = TRANSCRIBE_MODEL) {
  const res = await openai.audio.transcriptions.create({
    file: await toFile(audio, filename),
    model: model,
    language: 'ru',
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

const TERMS: [RegExp, string][] = [
  [/(?<!\p{L})дакс(?!\p{L})/giu, 'DAX'],
  [/(?<!\p{L})тек(?!\p{L})/giu, 'тейк'],
  [/(?<!\p{L})евро[\s-]?юсд(?!\p{L})/giu, 'EURUSD'],
];

export function normalizeTerms(text: string) {
  return TERMS.reduce((t, [re, to]) => t.replace(re, to), text);
}
