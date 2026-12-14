import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db, sql } from './client';
import { diaryEntries } from './schema';
import { getTradeStats, localDate } from './stats';
import { createUser } from '../../test/db';

const TZ = 'Europe/Kyiv';
// 00:30 on Dec 12 in Kyiv (UTC+2), but still Dec 11 in UTC.
const NOW = new Date('2026-12-11T22:30:00Z');

type TradeSeed = { at: string; result: number | null; take?: number | null; emotion?: string | null };

async function addTrade(userId: string, seed: TradeSeed) {
  await db.insert(diaryEntries).values({
    userId,
    type: 'trade',
    instrument: 'DAX',
    occurredAt: new Date(seed.at),
    resultPoints: seed.result === null ? null : String(seed.result),
    data: { direction: 'long', entry: 18450, stop: 18420, take: seed.take ?? null, reason: null, emotion: seed.emotion ?? null },
  });
}

describe('localDate', () => {
  it('uses the trader time zone, not UTC', () => {
    expect(localDate(NOW, TZ, 0)).toBe('2026-12-12');
    expect(localDate(NOW, 'UTC', 0)).toBe('2026-12-11');
  });

  it('counts calendar days back', () => {
    expect(localDate(NOW, TZ, 6)).toBe('2026-12-06');
  });
});

describe('getTradeStats', () => {
  afterAll(async () => {
    await sql.end();
  });

  describe('aggregates', () => {
    let userId: string;

    beforeAll(async () => {
      userId = await createUser();
      await addTrade(userId, { at: '2026-12-10T10:00:00Z', result: 20, take: 18500, emotion: 'FOMO' });
      await addTrade(userId, { at: '2026-12-10T11:00:00Z', result: -10, emotion: ' fomo ' });
      await addTrade(userId, { at: '2026-12-10T12:00:00Z', result: null, emotion: 'null' }); // old bad data
      await addTrade(userId, { at: '2026-12-10T13:00:00Z', result: 40, emotion: 'calm' });
      // Not a trade: must not be counted.
      await db.insert(diaryEntries).values({
        userId, type: 'pre_session', data: { mood: 'ok', plan: 'wait for the open', levels: [] },
      });
    });

    it('counts trades, results and averages', async () => {
      const s = await getTradeStats(userId, { period: 'all', timeZone: TZ, now: NOW });

      expect(s).toMatchObject({
        fromDate: null,
        trades: 4,
        withResult: 3,
        wins: 2,
        losses: 1,
        totalPoints: 50,
        avgWin: 30,
        avgLoss: -10,
        withoutTake: 3,
        instruments: 1,
      });
    });

    it('normalizes emotions and skips the string "null"', async () => {
      const s = await getTradeStats(userId, { period: 'all', timeZone: TZ, now: NOW });

      expect(s.topEmotions).toEqual([
        { emotion: 'fomo', count: 2 },
        { emotion: 'calm', count: 1 },
      ]);
    });
  });

  describe('period boundaries', () => {
    let userId: string;

    beforeAll(async () => {
      userId = await createUser();
      await addTrade(userId, { at: '2026-12-05T21:59:00Z', result: 1 }); // 23:59 Dec 5 in Kyiv: outside 7d
      await addTrade(userId, { at: '2026-12-05T22:00:00Z', result: 1 }); // 00:00 Dec 6 in Kyiv: inside 7d
      await addTrade(userId, { at: '2026-12-11T21:00:00Z', result: 1 }); // 23:00 Dec 11 in Kyiv: yesterday
      await addTrade(userId, { at: '2026-12-11T22:10:00Z', result: 1 }); // 00:10 Dec 12 in Kyiv: today
    });

    it('"today" starts at local midnight', async () => {
      const s = await getTradeStats(userId, { period: 'today', timeZone: TZ, now: NOW });

      expect(s.fromDate).toBe('2026-12-12');
      expect(s.trades).toBe(1);
    });

    it('the same moment in UTC is a different day (the bug we avoid)', async () => {
      const s = await getTradeStats(userId, { period: 'today', timeZone: 'UTC', now: NOW });

      expect(s.trades).toBe(2);
    });

    it('"7d" includes today and the 6 days before it', async () => {
      const s = await getTradeStats(userId, { period: '7d', timeZone: TZ, now: NOW });

      expect(s.fromDate).toBe('2026-12-06');
      expect(s.trades).toBe(3);
    });

    it('"until" gives stats as of a past moment, inclusive', async () => {
      const before = new Date('2026-12-11T20:00:00Z'); // 22:00 Dec 11 in Kyiv: before the 23:00 trade
      const at = new Date('2026-12-11T21:00:00Z'); // exactly the 23:00 trade

      const s1 = await getTradeStats(userId, { period: 'today', timeZone: TZ, now: before, until: before });
      const s2 = await getTradeStats(userId, { period: 'today', timeZone: TZ, now: at, until: at });

      expect(s1).toMatchObject({ fromDate: '2026-12-11', trades: 0 });
      expect(s2).toMatchObject({ fromDate: '2026-12-11', trades: 1 });
    });
  });

  describe('isolation', () => {
    it("never counts another user's trades", async () => {
      const [userA, userB] = await Promise.all([createUser(), createUser()]);
      await addTrade(userB, { at: '2026-12-10T10:00:00Z', result: 100, emotion: 'greed' });

      const s = await getTradeStats(userA, { period: 'all', timeZone: TZ, now: NOW });

      expect(s).toMatchObject({ trades: 0, totalPoints: 0, avgWin: null, topEmotions: [] });
    });
  });
});