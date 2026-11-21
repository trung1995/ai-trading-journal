import { and, desc, eq, getTableColumns, sql } from 'drizzle-orm';
import type { DiaryEntryInput } from '@journal/shared';
import { db } from './client';
import { diaryEntries, type DiaryEntry, NewDiaryEntry } from './schema';
import { type DiaryCursor, encodeCursor } from '../cursor';

function toRow(userId: string, input: DiaryEntryInput, rawTranscript?: string): NewDiaryEntry {
  const common = { userId, type: input.type, occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(), rawTranscript };

  if (input.type === 'trade') {
    const { type, occurredAt, instrument, resultPoints, ...data } = input;
    return { ...common, instrument, resultPoints: resultPoints === null ? null : String(resultPoints), data };
  }

  const { type, occurredAt, ...data } = input;
  return { ...common, data };
}

function fromRow(row: DiaryEntry) {
  return {
    id: row.id,
    type: row.type,
    occurredAt: row.occurredAt,
    ...(row.data as object),
    ...(row.type === 'trade' && {
      instrument: row.instrument,
      resultPoints: row.resultPoints === null ? null : Number(row.resultPoints),
    }),
  }
}

export async function upsertDiaryEntry(
  userId: string,
  input: DiaryEntryInput,
  idempotencyKey: string,
  rawTranscript?: string,
) {
  const row = toRow(userId, input, rawTranscript);

  const [result] = await db
    .insert(diaryEntries)
    .values({ ...row, idempotencyKey })
    .onConflictDoUpdate({
      target: [diaryEntries.userId, diaryEntries.idempotencyKey],
      set: {
        type: row.type,
        instrument: row.instrument ?? null,
        resultPoints: row.resultPoints ?? null,
        data: row.data,
        ...(input.occurredAt !== undefined && { occurredAt: row.occurredAt }),
        updatedAt: new Date()
      },
    })
    .returning({ ...getTableColumns(diaryEntries), inserted: sql<boolean>`(xmax = 0)` });

  const { inserted, ...entry } = result;
  return { entry: fromRow(entry), created: inserted }
}

export async function listDiaryEntries(
  userId: string,
  opts: { limit?: number; cursor?: DiaryCursor } = {}
) {
  const limit = Math.min(opts.limit ?? 20, 100);
  const byUser = eq(diaryEntries.userId, userId);
  const where = opts.cursor
    ? and(byUser, sql`(${diaryEntries.occurredAt}, ${diaryEntries.id}) < (${opts.cursor.t}::timestamptz, ${opts.cursor.id}::uuid)`)
    : byUser;

  const rows = await db
    .select()
    .from(diaryEntries)
    .where(where)
    .orderBy(desc(diaryEntries.occurredAt), desc(diaryEntries.id))
    .limit(limit + 1)

  const page = rows.slice(0, limit);
  const last = page.at(-1);
  const nextCursor = rows.length > limit && last
    ? encodeCursor({ t: last.occurredAt.toISOString(), id: last.id })
    : null;

  return { entries: page.map(fromRow), nextCursor };
}