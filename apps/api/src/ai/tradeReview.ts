import { readFile } from 'node:fs/promises';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import {
  SECTION_KEYS, SECTION_TOPICS, TRADE_VERDICTS, isTradeWarning,
  type SectionKey, type TradeFacts, type TradeVerdict, type TradeWarning,
} from '@journal/shared';
import { models, MODEL_ID } from './models';
import { calculateCost, fromAiSDK } from '../cost';
import { nonEmpty, type KnowledgeSource } from './planEvaluation';
import type { SectionText } from './queryRewrite';
import type { TradeForReview } from '../mentor/tradeContext';

const SYSTEM = await readFile(new URL('../../prompts/trade-review.md', import.meta.url), 'utf-8');

export type ReviewInput = {
  trade: TradeForReview;
  facts: TradeFacts;
  plan: SectionText[]; // filled sections only
  knowledge: KnowledgeSource[];
};

export type ModelReview = {
  verdict: TradeVerdict;
  summary: string;
  violations: { planSource: SectionKey; explanation: string }[];
  advice: { text: string; sources: string[] }[];
};

export type ReviewResult = { review: ModelReview; model: string; costUsd: number | null };
export type ReviewFn = (input: ReviewInput) => Promise<ReviewResult>;

type Keys = readonly [SectionKey, ...SectionKey[]];
type Ids = readonly [string, ...string[]];

// Violations may cite only plan sections; advice may cite only knowledge chunks.
// "The plan outranks the knowledge base" is enforced by the shape of the output, not only by the prompt.
function reviewSchema(planKeys: Keys, kbIds: Ids | null) {
  return z.object({
    verdict: z.enum(TRADE_VERDICTS),
    summary: z.string().describe("2–3 sentences in the plan's language"),
    violations: z.array(
      z.object({
        planSource: z.enum(planKeys).describe('Plan section whose rule was broken'),
        explanation: z.string().describe('One sentence: which rule was broken and how'),
      }),
    ),
    advice: z
      .array(
        z.object({
          text: z.string().describe('One concrete action for next time'),
          sources: kbIds ? z.array(z.enum(kbIds)).min(1).max(3) : z.array(z.string()).max(0),
        }),
      )
      .max(kbIds ? 3 : 0),
  });
}

const WARNING_TEXT: Record<TradeWarning, string> = {
  stop_wrong_side: 'the stop is on the wrong side of the entry: stop and take-profit may be swapped',
  take_wrong_side: 'the take-profit is on the wrong side of the entry',
};

// Old stored facts may hold free text instead of a code: pass it through as is.
const warningText = (w: string): string => (isTradeWarning(w) ? WARNING_TEXT[w] : w);

function renderPrompt({ trade, facts, plan, knowledge }: ReviewInput): string {
  const planXml =
    plan.length === 0
      ? '(the plan is empty)'
      : plan.map((s) => `<section key="${s.sectionKey}" topic="${SECTION_TOPICS[s.sectionKey]}">\n${s.text}\n</section>`).join('\n');

  const tradeXml = [
    `instrument: ${trade.instrument}`,
    `direction: ${trade.direction}`,
    `entry: ${trade.entry}`,
    `stop: ${trade.stop}`,
    `take: ${trade.take ?? 'none'}`,
    `result_points: ${trade.resultPoints ?? 'open'}`,
    `reason: ${trade.reason ?? 'not given'}`,
    `emotion: ${trade.emotion ?? 'not given'}`,
  ].join('\n');

  const day = facts.day;

  const factsXml = [
    `risk_reward: ${facts.riskReward === null ? 'n/a (no take-profit)' : `1:${facts.riskReward}`}`,
    `stop_distance: ${facts.stopDistance}`,
    `warnings: ${facts.warnings.length > 0 ? facts.warnings.map(warningText).join('; ') : 'none'}`,
    ...(day
      ? [
          `day: ${day.date} (trader's local date)`,
          `trade_number_today: ${day.tradeNumber} (this trade included)`,
          `points_before_this_trade: ${day.pointsBefore}`,
          `instruments_today: ${day.instruments}`,
        ]
      : []),
  ].join('\n');

  const kbXml = knowledge
    .map((k) => `<source id="${k.id}" title="${k.title} › ${k.heading}">\n${k.content}\n</source>`)
    .join('\n');

  return [
    `<plan>\n${planXml}\n</plan>`,
    `<trade>\n${tradeXml}\n</trade>`,
    `<facts>\n${factsXml}\n</facts>`,
    `<knowledge>\n${kbXml}\n</knowledge>`,
  ].join('\n');
}

export const reviewTrade: ReviewFn = async (input) => {
  // An empty plan still needs a valid enum; the server drops violations of unfilled sections.
  const planKeys: Keys = nonEmpty(input.plan.map((s) => s.sectionKey)) ?? SECTION_KEYS;
  const kbIds = nonEmpty(input.knowledge.map((k) => k.id));

  const { output, usage } = await generateText({
    model: models.coach,
    output: Output.object({ schema: reviewSchema(planKeys, kbIds) }),
    system: SYSTEM,
    prompt: renderPrompt(input),
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(45_000),
  });

  return { review: output, model: MODEL_ID, costUsd: calculateCost(MODEL_ID, fromAiSDK(usage)) };
};