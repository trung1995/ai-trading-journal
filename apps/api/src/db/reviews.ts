import { and, eq, sql } from 'drizzle-orm';
import { db } from './client';
import { diaryEntries, tradeReviews, type TradeReviewContent } from './schema';

export async function findOwnEntry(userId: string, entryId: string) {
  const [row] = await db
    .select({ id: diaryEntries.id, type: diaryEntries.type })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.id, entryId), eq(diaryEntries.userId, userId)));
  return row ?? null;
}

export async function getEntryForReview(userId: string, entryId: string) {
  const [row] = await db
    .select({ type: diaryEntries.type, instrument: diaryEntries.instrument, data: diaryEntries.data })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.id, entryId), eq(diaryEntries.userId, userId)));
  return row ?? null;
}

export async function saveReviewReady(
  userId: string,
  entryId: string,
  result: { content: TradeReviewContent; model: string; costUsd: number | null },
) {
  const values = {
    status: 'ready' as const,
    content: result.content,
    model: result.model,
    costUsd: result.costUsd?.toString() ?? null,
    error: null,
  };
  await db
    .insert(tradeReviews)
    .values({ entryId, userId, ...values })
    .onConflictDoUpdate({ target: tradeReviews.entryId, set: { ...values, updatedAt: new Date() } });
}

export async function getReview(userId: string, entryId: string) {
  const [row] = await db
    .select()
    .from(tradeReviews)
    .where(and(eq(tradeReviews.entryId, entryId), eq(tradeReviews.userId, userId)));
  return row ?? null;
}

export async function markReviewPending(userId: string, entryId: string) {
  await db
    .insert(tradeReviews)
    .values({ entryId, userId, status: 'pending' })
    .onConflictDoUpdate({
      target: tradeReviews.entryId,
      set: { status: 'pending', error: null, updatedAt: new Date() },
      setWhere: sql`${tradeReviews.status} = 'failed'`,
    });
}

export async function markReviewFailed(entryId: string, error: string) {
  await db
    .update(tradeReviews)
    .set({ status: 'failed', error, updatedAt: new Date() })
    .where(eq(tradeReviews.entryId, entryId));
}