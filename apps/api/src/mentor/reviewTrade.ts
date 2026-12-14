import type { Advice, Citation, DayFacts, TradeFacts, TradeReview, TradeVerdict, Violation } from '@journal/shared';
import { buildTextQueries, type RewriteTextsFn, type SectionText } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { KnowledgeSource } from '../ai/planEvaluation';
import type { ReviewFn } from '../ai/tradeReview';
import { computeTradeFacts, tradeSearchTexts, type TradeForReview } from './tradeContext';
import { retrieveKnowledge, type SearchFn } from './retrieve';

export type ReviewTradeDeps = { rewrite: RewriteTextsFn; embed: EmbedFn; search: SearchFn; review: ReviewFn };

export type ReviewTradeResult = {
  review: TradeReview;
  model: string;
  llmCostUsd: number;
  embeddingTokens: number;
  rewritten: boolean;
  invalidSourceIds: string[];
};

export async function buildTradeReview(
  trade: TradeForReview,
  plan: SectionText[],
  deps: ReviewTradeDeps,
  day: DayFacts,
): Promise<ReviewTradeResult> {
  // 1. Facts by code, knowledge by search.
  const facts: TradeFacts = {...computeTradeFacts(trade), day };
  const queryPlan = await buildTextQueries(tradeSearchTexts(trade), deps.rewrite);
  const { knowledge, embeddingTokens } = await retrieveKnowledge(queryPlan.queries, deps);

  // 2. One model call.
  const { review, model, costUsd } = await deps.review({ trade, facts, plan, knowledge });

  // 3. Verify every reference: a violation must point to a filled plan section, advice to a chunk we sent.
  const invalidSourceIds: string[] = [];
  const planByKey = new Map(plan.map((s) => [s.sectionKey, s.text]));
  const violations: Violation[] = review.violations.flatMap((v) => {
    const planQuote = planByKey.get(v.planSource);
    if (planQuote === undefined) {
      invalidSourceIds.push(`plan:${v.planSource}`);
      return [];
    }
    return [{ explanation: v.explanation, sectionKey: v.planSource, planQuote }];
  });

  const sourceById = new Map(knowledge.map((k) => [k.id, k]));
  const toCitation = (id: string): Citation[] => {
    const source: KnowledgeSource | undefined = sourceById.get(id);
    if (!source) {
      invalidSourceIds.push(id);
      return [];
    }
    return [{ title: source.title, heading: source.heading, quote: source.content }];
  };
  // Advice without a single valid source is dropped: no advice is better than unsupported advice.
  const advice: Advice[] = review.advice.flatMap((a) => {
    const citations = a.sources.flatMap(toCitation);
    return citations.length === 0 ? [] : [{ text: a.text, citations }];
  });

  // 4. The verdict must agree with the verified violations.
  const verdict: TradeVerdict =
    violations.length > 0 ? 'violation' : review.verdict === 'violation' ? 'unclear' : review.verdict;

  return {
    review: { version: 2, verdict, summary: review.summary, violations, advice: advice.slice(0, 3), facts },
    model,
    llmCostUsd: (queryPlan.costUsd ?? 0) + (costUsd ?? 0),
    embeddingTokens,
    rewritten: queryPlan.rewritten,
    invalidSourceIds,
  };
}