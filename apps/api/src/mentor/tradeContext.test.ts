import { describe, expect, it } from 'vitest';
import { computeDayFacts, computeTradeFacts, tradeSearchTexts, type TradeForReview } from './tradeContext';

const TRADE: TradeForReview = {
  instrument: 'EURUSD',
  direction: 'short',
  entry: 1.0842,
  stop: 1.0857,
  take: 1.0812,
  resultPoints: 18,
  reason: 'breakout of 1.0850',
  emotion: 'calm',
};

describe('computeTradeFacts', () => {
  it('computes the stop distance and risk-reward without floating-point noise', () => {
    expect(computeTradeFacts(TRADE)).toEqual({ riskReward: 2, stopDistance: 0.0015, warnings: [] });
  });

  it('has no risk-reward without a take-profit', () => {
    expect(computeTradeFacts({ ...TRADE, take: null }).riskReward).toBeNull();
  });

  it('warns when the stop is on the wrong side of the entry', () => {
    expect(computeTradeFacts({ ...TRADE, stop: 1.083 }).warnings).not.toHaveLength(0);
  });
});

describe('tradeSearchTexts', () => {
  it('builds separate queries for the setup and the emotion', () => {
    expect(tradeSearchTexts(TRADE)).toHaveLength(2);
  });

  it('skips the emotion query when there is no emotion', () => {
    expect(tradeSearchTexts({ ...TRADE, emotion: null })).toHaveLength(1);
  });

  it('falls back to a generic query when there is no reason and no emotion', () => {
    expect(tradeSearchTexts({ ...TRADE, reason: null, emotion: null })).toEqual(['short EURUSD trade']);
  });
});

describe('computeDayFacts', () => {
  it('pointsBefore excludes this trade', () => {
    expect(computeDayFacts('2026-12-11', { trades: 3, totalPoints: -40, instruments: 1 }, -10)).toEqual({
      date: '2026-12-11', tradeNumber: 3, pointsBefore: -30, instruments: 1,
    });
  });

  it('an open trade (no result) does not change the day total', () => {
    expect(computeDayFacts('2026-12-11', { trades: 2, totalPoints: 25, instruments: 2 }, null)).toMatchObject({
      pointsBefore: 25,
    });
  });
});