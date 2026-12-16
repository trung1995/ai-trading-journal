import { LanguageModelUsage } from "ai";

export type TModel = 'gpt-5' | 'gpt-5-mini' | 'gpt-5-nano' | 'gpt-4.1-mini' | 'claude-sonnet-5-5' | 'claude-haiku-5-5'

export type Usage = {
  input: number;
  cacheRead: number;
  cacheWrite?: number;
  output: number;
}

type Price = Usage & { longContext?: Usage & { threshold: number } }

const PRICES: Record<TModel, Price> = {
  'gpt-5': { input: 1.25, cacheRead: 0.125, output: 10 },
  'gpt-5-mini': { input: 0.25, cacheRead: 0.025, output: 2.0 },
  'gpt-5-nano': { input: 0.05, cacheRead: 0.005, output: 0.4 },
  'gpt-4.1-mini': { input: 0.4, cacheRead: 0.1, output: 1.6 },
  'claude-sonnet-5-5': { input: 2, cacheRead: 0.10, cacheWrite: 2.50, output: 10 },
  'claude-haiku-5-5': {
    input: 0.10, cacheRead: 0.01, cacheWrite: 0.125, output: 0.50,
    longContext: { threshold: 100_000, input: 0.50, cacheRead: 0.05, cacheWrite: 0.625, output: 2.50 },
  },
}

const TRANSCRIBE_PRICES: Record<string, { audioIn: number; textIn: number; out: number }> = {
  'gpt-4o-transcribe': { audioIn: 6, textIn: 2.5, out: 10 },
  'gpt-4o-mini-transcribe': { audioIn: 3, textIn: 1.25, out: 5 },
}

type TranscribeUsage = {
  type?: string;
  input_tokens?: number;
  output_tokens?: number;
  input_token_details?: { audio_tokens?: number; text_tokens?: number };
};

export function transcriptionCost(model: string, usage: TranscribeUsage | undefined): number | null {
  const p = TRANSCRIBE_PRICES[model];
  if (!p || !usage || usage.type !== 'tokens') return null;

  const audio = usage.input_token_details?.audio_tokens ?? usage.input_tokens ?? 0;
  const textIn = usage.input_token_details?.text_tokens ?? 0;
  const out = usage.output_tokens ?? 0;

  return (audio * p.audioIn + textIn * p.textIn + out * p.out) / 1e6;
}

function findPrice(model: string): Price | undefined {
  const key = (Object.keys(PRICES) as TModel[])
    .filter(k => model.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return key ? PRICES[key] : undefined;
}

export function fromAiSDK(u: LanguageModelUsage): Usage {
  const cacheRead = u.inputTokenDetails?.cacheReadTokens ?? 0;
  const cacheWrite = u.inputTokenDetails?.cacheWriteTokens ?? 0;
  // inputTokens is the total and already includes cached tokens, so bill only the uncached part at the input rate.
  const input =
    u.inputTokenDetails?.noCacheTokens ??
    Math.max(0, (u.inputTokens ?? 0) - cacheRead - cacheWrite);

  return {
    input,
    output: u.outputTokens ?? 0,
    cacheRead,
    cacheWrite,
  }
}

export function calculateCost(model: string, usage: Usage): number | null {
  const base = findPrice(model);
  if (!base) {
    console.warn(`Price for model ${model} not found.`);
    return null;
  }
  const promptTokens = usage.input + usage.cacheRead + (usage.cacheWrite ?? 0);
  const p = base.longContext && promptTokens > base.longContext?.threshold ? base.longContext : base

  return (usage.input * p.input + usage.cacheRead * p.cacheRead + (usage.cacheWrite ?? 0) * (p.cacheWrite ?? 0) + usage.output * p.output) / 1e6
}

// Money is stored as integer micro-dollars (1 = $0.000001). Round to whole nano-dollars first
// to drop float noise (0.0015 * 1e6 = 1500.0000000000002), then round up in our favour.
export function toMicroUsd(usd: number): number {
  return Math.ceil(Math.round(usd * 1e9) / 1e3);
}