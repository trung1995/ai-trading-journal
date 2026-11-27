import { generateText, Output } from 'ai';
import { z } from 'zod';
import { models, MODEL_ID } from './models';
import { calculateCost, fromAiSDK } from '../cost';
import type { TradeReviewContent } from '../db/schema';

export const TradeReviewSchema = z.object({
  verdict: z.enum(['by_plan', 'violation', 'unclear']).describe('Соответствует ли сделка торговому плану'),
  summary: z.string().describe('2–3 предложения: что было по плану и что нарушено'),
  improvements: z.array(z.string()).max(3).describe('До трёх конкретных действий на следующий раз'),
});

export type ReviewInput = { trade: string; plan: string };
export type ReviewResult = { content: TradeReviewContent; model: string; costUsd: number | null };
export type ReviewFn = (input: ReviewInput) => Promise<ReviewResult>;

export const reviewTrade: ReviewFn = async ({ trade, plan }) => {
  const { output, usage } = await generateText({
    model: models.coach,
    output: Output.object({ schema: TradeReviewSchema }),
    system: 'Ты коуч трейдера. Оцени сделку только по его торговому плану. Если в плане нет правила — так и скажи, не придумывай.',
    prompt: `<trading_plan>\n${plan}\n</trading_plan>\n<trade>\n${trade}\n</trade>`,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(30_000),
  });
  return { content: output, model: MODEL_ID, costUsd: calculateCost(MODEL_ID, fromAiSDK(usage)) };
};