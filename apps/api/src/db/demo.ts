import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { SECTION_KEYS, type Citation, type TradeReview } from '@journal/shared';
import { db } from './client';
import { diaryEntries, kbChunks, kbDocuments, planSections, tradeReviews, userBudgets } from './schema';
import type { Budget } from './budgets';
import { DEMO_PLAN, DEMO_TRADES, type DemoTrade } from '../demo/seed';
import { DEMO_BUDGET_MICRO_USD } from '../demo/limits';
import { computeDayFacts, computeTradeFacts } from '../mentor/tradeContext';

// Dates are relative to activation, so "how was my week?" always has data.
function occurredAt(now: Date, t: DemoTrade): Date {
  if ('hoursAgo' in t) return new Date(now.getTime() - t.hoursAgo * 60 * 60 * 1000);
  const hours = Number(t.time.slice(0, 2));
  const minutes = Number(t.time.slice(3, 5));
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - t.daysAgo, hours, minutes));
}

// Creates the sandbox in one transaction: budget, plan, trades and ready reviews — all or nothing.
// Returns null when another request has already created it.
export async function activateDemo(userId: string, now: Date = new Date()): Promise<Budget | null> {
  return db.transaction(async (tx) => {
    // The budget goes first: the primary key lets exactly one parallel request through.
    const [budget] = await tx
      .insert(userBudgets)
      .values({ userId, limitMicroUsd: DEMO_BUDGET_MICRO_USD, demo: true })
      .onConflictDoNothing({ target: userBudgets.userId })
      .returning({ limitMicroUsd: userBudgets.limitMicroUsd, demo: userBudgets.demo });
    if (!budget) return null;

    await tx.insert(planSections).values(
      SECTION_KEYS.map((sectionKey) => ({ userId, sectionKey, content: { text: DEMO_PLAN[sectionKey] } })),
    );

    // Knowledge-base quotes come from the database verbatim, as in a real review.
    const chunks = await tx
      .select({ slug: kbDocuments.slug, title: kbDocuments.title, heading: kbChunks.heading, quote: kbChunks.content })
      .from(kbChunks)
      .innerJoin(kbDocuments, eq(kbChunks.documentId, kbDocuments.id));
    const citationBySource = new Map<string, Citation>(
      chunks.map((c) => [`${c.slug}#${c.heading}`, { title: c.title, heading: c.heading, quote: c.quote }]),
    );

    // Day facts are counted as the trades go, the same way the worker counts them for a real review.
    const days = new Map<string, { trades: number; points: number; instruments: Set<string> }>();

    for (const t of DEMO_TRADES) {
      const at = occurredAt(now, t);
      const date = at.toISOString().slice(0, 10);
      const day = days.get(date) ?? { trades: 0, points: 0, instruments: new Set<string>() };
      day.trades += 1;
      day.points += t.resultPoints ?? 0;
      day.instruments.add(t.instrument);
      days.set(date, day);

      const trade = { ...t, reason: t.reason, emotion: t.emotion };
      const violations = t.review.violations.map((v) => ({
        explanation: v.explanation,
        sectionKey: v.sectionKey,
        planQuote: DEMO_PLAN[v.sectionKey],
      }));
      // Advice without a source in the database is dropped, as in a real review.
      const advice = t.review.advice.flatMap((a) => {
        const citation = citationBySource.get(a.source);
        return citation ? [{ text: a.text, citations: [citation] }] : [];
      });
      const content: TradeReview = {
        version: 2,
        verdict: violations.length > 0 ? 'violation' : 'by_plan',
        summary: t.review.summary,
        violations,
        advice,
        facts: {
          ...computeTradeFacts(trade),
          day: computeDayFacts(
            date,
            { trades: day.trades, totalPoints: day.points, instruments: day.instruments.size },
            t.resultPoints,
          ),
        },
      };

      // The id is set here so the review can point to its entry without relying on insert order.
      const entryId = randomUUID();
      await tx.insert(diaryEntries).values({
        id: entryId,
        userId,
        type: 'trade',
        occurredAt: at,
        instrument: t.instrument,
        resultPoints: t.resultPoints === null ? null : String(t.resultPoints),
        data: { direction: t.direction, entry: t.entry, stop: t.stop, take: t.take, reason: t.reason, emotion: t.emotion },
      });
      await tx.insert(tradeReviews).values({ entryId, userId, status: 'ready', content, model: 'demo-seed', costUsd: null });
    }

    return budget;
  });
}