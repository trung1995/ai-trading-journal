import { describe, expect, it, vi } from 'vitest';
import type { RewriteTextsFn } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { ModelReview, ReviewFn } from '../ai/tradeReview';
import type { KbHit } from '../db/kb';
import type { SearchFn } from './retrieve';
import type { TradeForReview } from './tradeContext';
import { buildTradeReview, type ReviewTradeDeps } from './reviewTrade';
import type { DayFacts } from '@journal/shared';

const DAY: DayFacts = { date: '2026-12-11', tradeNumber: 1, pointsBefore: 0, instruments: 1 };

const TRADE: TradeForReview = {
  instrument: 'DAX',
  direction: 'long',
  entry: 18450,
  stop: 18420,
  take: 18510,
  resultPoints: -30,
  reason: 'entered before the candle closed',
  emotion: 'hurry',
};
const HIT: KbHit = {
  chunkId: 'chunk-1',
  slug: 'setups',
  title: 'Setups',
  heading: 'Breakout of a level',
  content: 'Wait for the candle to close.',
  similarity: 0.5,
};

function deps(review: ModelReview): ReviewTradeDeps {
  return {
    rewrite: vi.fn<RewriteTextsFn>(async (texts) => ({ queries: texts, costUsd: 0 })),
    embed: vi.fn<EmbedFn>(async (values) => ({ embeddings: values.map(() => [0.1]), tokens: values.length })),
    search: vi.fn<SearchFn>(async () => [HIT]),
    review: vi.fn<ReviewFn>(async () => ({ review, model: 'test-model', costUsd: 0.001 })),
  };
}

const PLAN = [{ sectionKey: 'setups' as const, text: 'Breakout: enter only after the M15 candle closes' }];

describe('buildTradeReview', () => {
  it('quotes the broken plan rule and the knowledge source verbatim', async () => {
    const result = await buildTradeReview(TRADE, PLAN, deps({
      verdict: 'violation',
      summary: 'Entered too early.',
      violations: [{ planSource: 'setups', explanation: 'Entered before the close.' }],
      advice: [{ text: 'Wait for the close.', sources: ['kb-1'] }],
    }), DAY);

    expect(result.review).toMatchObject({
      version: 2,
      verdict: 'violation',
      violations: [{ sectionKey: 'setups', planQuote: PLAN[0].text }],
      advice: [{ citations: [{ title: 'Setups', heading: 'Breakout of a level', quote: HIT.content }] }],
      facts: { riskReward: 2, stopDistance: 30, warnings: [], day: DAY },
    });
  });

  it('drops a violation of an unfilled section and downgrades the verdict to unclear', async () => {
    const result = await buildTradeReview(TRADE, PLAN, deps({
      verdict: 'violation',
      summary: 'Too much risk.',
      violations: [{ planSource: 'risk', explanation: 'Risked too much.' }],
      advice: [],
    }), DAY);

    expect(result.review.violations).toEqual([]);
    expect(result.review.verdict).toBe('unclear');
    expect(result.invalidSourceIds).toEqual(['plan:risk']);
  });

  it('drops advice whose only source was not sent to the model', async () => {
    const result = await buildTradeReview(TRADE, PLAN, deps({
      verdict: 'by_plan',
      summary: 'Fine.',
      violations: [],
      advice: [{ text: 'Invented advice.', sources: ['kb-42'] }],
    }), DAY);

    expect(result.review.advice).toEqual([]);
    expect(result.invalidSourceIds).toEqual(['kb-42']);
  });
});