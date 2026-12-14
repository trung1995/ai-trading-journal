import { generateText, Output } from 'ai';
import { z } from 'zod';
import { SECTION_KEYS, type SectionKey } from '@journal/shared';
import { models, MODEL_ID } from './models';
import { calculateCost, fromAiSDK } from '../cost';
import { SECTION_TOPICS } from '@journal/shared';

export type SectionText = { sectionKey: SectionKey; text: string };
export type RewriteResult = { queries: Map<SectionKey, string>; costUsd: number | null };
export type RewriteFn = (sections: SectionText[]) => Promise<RewriteResult>;

const RewriteSchema = z.object({
  queries: z.array(
    z.object({
      sectionKey: z.enum(SECTION_KEYS),
      query: z.string().describe('Short English search query in standard trading terms, no filler words'),
    }),
  ),
});

const SYSTEM = [
  "You turn sections of a trader's plan into search queries for an English knowledge base about trading.",
  'For each section write one short English query (5–15 words) that captures its rules.',
  'Translate to English, keep the numbers, and use standard trading terms such as "risk per trade", "daily loss limit", "revenge trading".',
  'Drop filler words. Do not add rules that are not in the text.',
].join('\n');

export const rewriteQueries: RewriteFn = async (sections) => {
  const prompt = sections.map((s) => `<section key="${s.sectionKey}" topic="${SECTION_TOPICS[s.sectionKey]}">\n${s.text}\n</section>`).join('\n');
  const { output, usage } = await generateText({
    model: models.coach,
    output: Output.object({ schema: RewriteSchema }),
    system: SYSTEM,
    prompt,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(10_000),
  });

  const queries = new Map<SectionKey, string>();
  for (const q of output.queries) {
    if (q.query.trim() !== '') queries.set(q.sectionKey, q.query.trim());
  }
  return { queries, costUsd: calculateCost(MODEL_ID, fromAiSDK(usage)) };
};

export type QueryPlan = {
  queries: string[]; // same order as the input sections
  rewritten: boolean;
  costUsd: number | null;
  error?: string;
};

// Rewriting only improves search quality, so its failure must not break the feature.
export async function buildQueries(sections: SectionText[], rewrite: RewriteFn): Promise<QueryPlan> {
  try {
    const { queries, costUsd } = await rewrite(sections);
    // A section the model skipped falls back to its original text.
    return { queries: sections.map((s) => queries.get(s.sectionKey) ?? s.text), rewritten: true, costUsd };
  } catch (err) {
    return {
      queries: sections.map((s) => s.text),
      rewritten: false,
      costUsd: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const TextRewriteSchema = z.object({
  queries: z.array(
    z.object({
      index: z.number().int().describe('The index attribute of the <text>'),
      query: z.string().describe('Short English search query in standard trading terms'),
    }),
  ),
});

const TEXT_SYSTEM = [
  'You turn notes from a trading journal into search queries for an English knowledge base about trading.',
  'For each <text>, write one short English query (5–15 words) that captures its meaning, and return it with the same index.',
  'Translate to English and use standard trading terms such as "breakout", "FOMO", "revenge trading".',
  'Drop filler words. Do not add facts that are not in the text.',
].join('\n');

export type RewriteTextsFn = (texts: string[]) => Promise<{ queries: string[]; costUsd: number | null }>;

export const rewriteTexts: RewriteTextsFn = async (texts) => {
  const prompt = texts.map((t, i) => `<text index="${i}">\n${t}\n</text>`).join('\n');
  const { output, usage } = await generateText({
    model: models.coach,
    output: Output.object({ schema: TextRewriteSchema }),
    system: TEXT_SYSTEM,
    prompt,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(10_000),
  });
  if (output.queries.length !== texts.length) throw new Error('Rewrite returned a different number of queries');

  const byIndex = new Map(output.queries.map((q) => [q.index, q.query.trim()]));
  const queries = texts.map((text, i) => byIndex.get(i) || text);
  return { queries, costUsd: calculateCost(MODEL_ID, fromAiSDK(usage)) };
};

// Same graceful degradation as buildQueries: rewriting improves search but is not required.
export async function buildTextQueries(texts: string[], rewrite: RewriteTextsFn): Promise<QueryPlan> {
  try {
    const { queries, costUsd } = await rewrite(texts);
    return { queries, rewritten: true, costUsd };
  } catch (err) {
    return { queries: texts, rewritten: false, costUsd: null, error: err instanceof Error ? err.message : String(err) };
  }
}