import { tool } from 'ai';
import { z } from 'zod';
import { getTradeStats, STATS_PERIODS } from '../db/stats';

// Server-side tool: runs without a confirmation card because it only reads.
// userId and timeZone come from the verified request, never from the model.
export function statsTool(userId: string, timeZone: string) {
  return tool({
    description: [
      "Get the trader's own statistics from the diary for a period:",
      'number of trades, wins, losses, total and average result in points,',
      'trades without a take-profit, most frequent emotions.',
      'Use it for questions about past results: "how was my week", "how many trades today", "do I lose more than I win".',
      'Not for general trading questions.',
    ].join(' '),
    inputSchema: z.object({
      period: z
        .enum(STATS_PERIODS)
        .describe('today = since local midnight; 7d / 30d = today and the previous 6 / 29 days; all = the whole diary'),
    }),
    execute: ({ period }) => getTradeStats(userId, { period, timeZone }),
  });
}