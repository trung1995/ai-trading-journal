import { embedMany } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { env } from '../env';

const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });

export const EMBEDDING_MODEL_ID = 'text-embedding-3-small';
const model = openai.embedding(EMBEDDING_MODEL_ID);

export type EmbedResult = { embeddings: number[][]; tokens: number };
export type EmbedFn = (values: string[]) => Promise<EmbedResult>;

// Retries live in BullMQ, so the SDK must not retry on its own (day 14: retries multiply).
export const embedTexts: EmbedFn = async (values) => {
  const { embeddings, usage } = await embedMany({
    model,
    values,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(30_000),
  });
  return { embeddings, tokens: usage.tokens };
};