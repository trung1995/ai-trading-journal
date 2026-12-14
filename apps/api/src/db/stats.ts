import { and, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { db } from './client';
import { diaryEntries } from './schema';

export const STATS_PERIODS = ['today', '7d', '30d', 'all'] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

// Calendar days back from today in the trader's time zone. null = no lower bound.
const DAYS_BACK: Record<StatsPeriod, number | null> = { today: 0, '7d': 6, '30d': 29, all: null };

export type TradeStats = {
  period: StatsPeriod;
  timeZone: string;
  fromDate: string | null; // first day of the period (YYYY-MM-DD, trader's local date)
  trades: number;
  withResult: number; // trades with a known result; the base for wins and losses
  instruments: number; // distinct instruments; points of different instruments don't add up
  wins: number;
  losses: number;
  totalPoints: number;
  avgWin: number | null;
  avgLoss: number | null;
  withoutTake: number;
  topEmotions: { emotion: string; count: number }[];
};

// Trader's local calendar date `daysBack` days ago, as YYYY-MM-DD.
export function localDate(now: Date, timeZone: string, daysBack: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone }).format(now); // en-CA formats as YYYY-MM-DD
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - daysBack);
  return d.toISOString().slice(0, 10);
}

export async function getTradeStats(
  userId: string,
  opts: { period: StatsPeriod; timeZone: string; now?: Date; until?: Date },
): Promise<TradeStats> {
  const days = DAYS_BACK[opts.period];
  const fromDate = days === null ? null : localDate(opts.now ?? new Date(), opts.timeZone, days);

  const conditions: SQL[] = [eq(diaryEntries.userId, userId), eq(diaryEntries.type, 'trade')];
  if (fromDate !== null) {
    // Local midnight of fromDate, converted to UTC: timestamps are stored in UTC.
    conditions.push(gte(diaryEntries.occurredAt, sql`(${fromDate}::timestamp AT TIME ZONE ${opts.timeZone})`));
  }
  if (opts.until) {
    conditions.push(lte(diaryEntries.occurredAt, opts.until));
  }

  const where = and(...conditions);

  const rp = diaryEntries.resultPoints;
  const [totals] = await db
    .select({
      trades: sql<number>`count(*)::int`,
      withResult: sql<number>`count(${rp})::int`,
      wins: sql<number>`(count(*) filter (where ${rp} > 0))::int`,
      losses: sql<number>`(count(*) filter (where ${rp} < 0))::int`,
      totalPoints: sql<number>`coalesce(sum(${rp}), 0)::float8`,
      avgWin: sql<number | null>`round(avg(${rp}) filter (where ${rp} > 0), 1)::float8`,
      avgLoss: sql<number | null>`round(avg(${rp}) filter (where ${rp} < 0), 1)::float8`,
      withoutTake: sql<number>`(count(*) filter (where ${diaryEntries.data}->>'take' is null))::int`,
      instruments: sql<number>`count(distinct ${diaryEntries.instrument})::int`,
    })
    .from(diaryEntries)
    .where(where);
  if (!totals) throw new Error('stats query returned no row');

  // Normalize so "FOMO" and " fomo " are one emotion; the string "null" is old bad data.
  const emotion = sql<string>`lower(trim(${diaryEntries.data}->>'emotion'))`;
  const emotionCount = sql<number>`count(*)::int`;
  const topEmotions = await db
    .select({ emotion, count: emotionCount })
    .from(diaryEntries)
    .where(and(where, sql`${emotion} not in ('', 'null')`))
    .groupBy(emotion)
    .orderBy(desc(emotionCount))
    .limit(3);

  return { period: opts.period, timeZone: opts.timeZone, fromDate, ...totals, topEmotions };
}