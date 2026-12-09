import { SECTION_KEYS, type PlanEvaluation, type PlanSectionEvaluation, type SectionKey } from '@journal/shared';
import { buildQueries, type RewriteFn, type SectionText } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { EvaluateFn, KnowledgeSource } from '../ai/planEvaluation';
import type { KbHit } from '../db/kb';

export type SearchFn = (embedding: number[], limit: number) => Promise<KbHit[]>;
export type EvaluatePlanDeps = { rewrite: RewriteFn; embed: EmbedFn; search: SearchFn; evaluate: EvaluateFn };

export type EvaluatePlanResult = {
  evaluation: PlanEvaluation;
  queries: string[];
  rewritten: boolean;
  rewriteError?: string;
  invalidSourceIds: string[];
  llmCostUsd: number;
  embeddingTokens: number;
};

const TOP_K = 3;

const placeholder = (sectionKey: SectionKey, verdict: 'empty' | 'no_basis'): PlanSectionEvaluation => ({
  sectionKey,
  verdict,
  comment: '',
  citations: [],
});

export async function evaluatePlan(
  plan: Partial<Record<SectionKey, string>>,
  deps: EvaluatePlanDeps,
): Promise<EvaluatePlanResult> {
  const filled: SectionText[] = SECTION_KEYS.flatMap((sectionKey) => {
    const text = plan[sectionKey]?.trim() ?? '';
    return text === '' ? [] : [{ sectionKey, text }];
  });
  if (filled.length === 0) {
    return {
      evaluation: { sections: SECTION_KEYS.map((key) => placeholder(key, 'empty')) },
      queries: [],
      rewritten: false,
      invalidSourceIds: [],
      llmCostUsd: 0,
      embeddingTokens: 0,
    };
  }

  // 1. Queries in the knowledge base language; falls back to the original texts.
  const queryPlan = await buildQueries(filled, deps.rewrite);

  // 2. Top-k chunks per section; a chunk found for several sections is sent once.
  const { embeddings, tokens } = await deps.embed(queryPlan.queries);
  const hits = (await Promise.all(embeddings.map((e) => deps.search(e, TOP_K)))).flat();
  const unique = new Map<string, KbHit>(hits.map((h) => [h.chunkId, h]));
  // Short ids are easier for the model than uuids and cost fewer tokens.
  const knowledge: KnowledgeSource[] = [...unique.values()].map((h, i) => ({
    id: `kb-${i + 1}`,
    title: h.title,
    heading: h.heading,
    content: h.content,
  }));

  // 3. One model call for all sections.
  const { evaluations, costUsd } = await deps.evaluate({ sections: filled, knowledge });

  // 4. Verify every cited id and attach the verbatim quote from the database.
  const sourceById = new Map(knowledge.map((k) => [k.id, k]));
  const invalidSourceIds: string[] = [];
  const byKey = new Map<SectionKey, PlanSectionEvaluation>();
  for (const e of evaluations) {
    const citations = e.sources.flatMap((id) => {
      const source = sourceById.get(id);
      if (!source) {
        invalidSourceIds.push(id);
        return [];
      }
      return [{ title: source.title, heading: source.heading, quote: source.content }];
    });
    byKey.set(e.sectionKey, { sectionKey: e.sectionKey, verdict: e.verdict, comment: e.comment, citations });
  }

  const filledKeys = new Set(filled.map((s) => s.sectionKey));
  const sections = SECTION_KEYS.map(
    (key) => byKey.get(key) ?? placeholder(key, filledKeys.has(key) ? 'no_basis' : 'empty'),
  );

  return {
    evaluation: { sections },
    queries: queryPlan.queries,
    rewritten: queryPlan.rewritten,
    rewriteError: queryPlan.error,
    invalidSourceIds,
    llmCostUsd: (queryPlan.costUsd ?? 0) + (costUsd ?? 0),
    embeddingTokens: tokens,
  };
}