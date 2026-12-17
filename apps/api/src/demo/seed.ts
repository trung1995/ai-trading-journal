import type { SectionKey } from '@journal/shared';

// The demo sandbox: one trader's plan and five days of trades with ready-made reviews.
// Reviews are written by hand, not generated: instant, free and always the same quality.
// Dates, facts, plan quotes and knowledge-base quotes are filled in by code on activation.

// Earlier days use a fixed UTC time; today's trades are placed a few hours before activation,
// so a visitor never sees a trade in the future.
type When = { daysAgo: number; time: string } | { hoursAgo: number };

export type DemoTrade = When & {
  instrument: string;
  direction: 'long' | 'short';
  entry: number;
  stop: number;
  take: number | null;
  resultPoints: number | null;
  reason: string;
  emotion: string;
  review: {
    summary: string;
    violations: { sectionKey: SectionKey; explanation: string }[];
    advice: { text: string; source: string }[]; // source: '<kb slug>#<section heading>'
  };
};

export const DEMO_PLAN: Record<SectionKey, string> = {
  market: 'DAX only. No other instruments.',
  session: 'Trade from 09:00 to 12:00 Kyiv time. No trading after lunch.',
  setups: 'A breakout of a level with a retest, or a bounce off a strong level. No entries in the middle of a range.',
  risk: 'Risk 1% per trade. The stop is set before entry and never moved against the trade. Risk-reward at least 1:2.',
  stop_rules: 'At most 3 trades a day. Stop trading for the day after −50 points.',
  psychology: 'No revenge trades after a loss. If I feel rushed or angry, I skip the trade.',
};

export const DEMO_TRADES: DemoTrade[] = [
  {
    daysAgo: 5, time: '08:15', instrument: 'DAX', direction: 'long',
    entry: 18450, stop: 18420, take: 18510, resultPoints: 60,
    reason: 'Breakout of 18440 with a retest', emotion: 'calm',
    review: {
      summary: 'A clean trade by the plan: a breakout with a retest, the stop set before entry and a 1:2 risk-reward.',
      violations: [],
      advice: [{ text: 'Keep writing down the reason before entry, as here: it keeps later reviews honest.', source: 'psychology#Keeping a journal' }],
    },
  },
  {
    daysAgo: 5, time: '09:40', instrument: 'DAX', direction: 'short',
    entry: 18520, stop: 18545, take: 18470, resultPoints: -25,
    reason: 'Bounce off resistance at 18520', emotion: 'calm',
    review: {
      summary: 'A loss, but by the plan: the setup, the stop and the risk-reward all match. A loss within the rules is the cost of trading.',
      violations: [],
      advice: [{ text: 'Treat this loss as a planned expense, not as a mistake to fix with the next trade.', source: 'psychology#Accepting losses' }],
    },
  },
  {
    daysAgo: 4, time: '08:05', instrument: 'DAX', direction: 'long',
    entry: 18380, stop: 18350, take: 18440, resultPoints: -30,
    reason: 'Breakout of 18370 after the open', emotion: 'calm',
    review: {
      summary: 'By the plan: the stop was hit exactly where it was set, and the loss stayed at the planned size.',
      violations: [],
      advice: [{ text: 'The stop did its job here: it capped the loss at the planned size.', source: 'risk-management#Stop-loss' }],
    },
  },
  {
    daysAgo: 4, time: '08:20', instrument: 'DAX', direction: 'long',
    entry: 18360, stop: 18340, take: 18380, resultPoints: -20,
    reason: 'Wanted to win back the previous loss', emotion: 'angry',
    review: {
      summary: 'A revenge trade 15 minutes after a loss, with a risk-reward of only 1:1.',
      violations: [
        { sectionKey: 'psychology', explanation: 'The entry came right after a loss, to win it back, and the trader felt angry.' },
        { sectionKey: 'risk', explanation: 'The risk-reward is 1:1, below the 1:2 the plan requires.' },
      ],
      advice: [{ text: 'After a loss, take a fixed break before the next entry.', source: 'psychology#Revenge trading after a loss' }],
    },
  },
  {
    daysAgo: 4, time: '08:50', instrument: 'DAX', direction: 'short',
    entry: 18340, stop: 18360, take: 18290, resultPoints: -20,
    reason: 'Felt the market would drop', emotion: 'frustrated',
    review: {
      summary: 'The day was already at −50 points before this trade, and the entry had no setup from the plan.',
      violations: [
        { sectionKey: 'stop_rules', explanation: 'The day was at −50 points before this entry; the plan says to stop trading at −50.' },
        { sectionKey: 'setups', explanation: 'A feeling is not a setup: there was no level and no breakout or bounce.' },
      ],
      advice: [{ text: 'When the daily limit is reached, close the platform for the day.', source: 'risk-management#Daily loss limit' }],
    },
  },
  {
    daysAgo: 3, time: '10:30', instrument: 'BTC', direction: 'long',
    entry: 97000, stop: 96700, take: 97600, resultPoints: 400,
    reason: 'Saw a big green candle and jumped in', emotion: 'FOMO',
    review: {
      summary: 'Profitable, but outside the plan: a profit does not make a trade right.',
      violations: [
        { sectionKey: 'market', explanation: 'BTC is outside the plan, which allows DAX only.' },
        { sectionKey: 'psychology', explanation: 'A FOMO entry: the trader felt rushed and still took the trade.' },
      ],
      advice: [{ text: 'If you are chasing a candle, you are late: wait for the next setup instead.', source: 'psychology#Fear of missing out (FOMO)' }],
    },
  },
  {
    daysAgo: 2, time: '08:10', instrument: 'DAX', direction: 'short',
    entry: 18610, stop: 18640, take: 18550, resultPoints: 60,
    reason: 'Bounce off resistance at 18610', emotion: 'calm',
    review: {
      summary: 'By the plan: a bounce off a strong level with a 1:2 risk-reward, and the take was reached.',
      violations: [],
      advice: [{ text: 'A bounce works best from a level the price has respected before.', source: 'setups#Bounce off a level' }],
    },
  },
  {
    daysAgo: 2, time: '09:00', instrument: 'DAX', direction: 'long',
    entry: 18580, stop: 18560, take: 18640, resultPoints: -45,
    reason: 'Moved the stop lower, hoping for a reversal', emotion: 'hope',
    review: {
      summary: 'A 45-point loss with a 20-point stop: the stop was moved against the trade.',
      violations: [
        { sectionKey: 'risk', explanation: 'The stop was moved lower during the trade, and the loss grew to more than twice the planned size.' },
      ],
      advice: [{ text: 'A stop can move only in the direction of the trade, never against it.', source: 'risk-management#Moving the stop' }],
    },
  },
  {
    hoursAgo: 3, instrument: 'DAX', direction: 'long',
    entry: 18700, stop: 18680, take: 18760, resultPoints: 60,
    reason: 'Breakout of the morning high with a retest', emotion: 'calm',
    review: {
      summary: 'A textbook trade: a breakout with a retest and a 1:3 risk-reward, closed at the take.',
      violations: [],
      advice: [{ text: 'Waiting for the retest is what kept the stop short here.', source: 'setups#Breakout of a level' }],
    },
  },
  {
    hoursAgo: 1, instrument: 'DAX', direction: 'long',
    entry: 18750, stop: 18735, take: 18765, resultPoints: 15,
    reason: 'Quick scalp in the middle of the range', emotion: 'bored',
    review: {
      summary: 'A small profit from a trade the plan does not allow: the middle of a range, with a 1:1 risk-reward.',
      violations: [
        { sectionKey: 'setups', explanation: 'An entry in the middle of the range; the plan allows only breakouts with a retest or bounces off a level.' },
        { sectionKey: 'risk', explanation: 'The risk-reward is 1:1, below the 1:2 the plan requires.' },
      ],
      advice: [{ text: 'Boredom is not a setup: run the pre-entry checklist before every trade.', source: 'setups#Pre-entry checklist' }],
    },
  },
];