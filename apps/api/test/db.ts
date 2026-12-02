import { randomUUID } from 'node:crypto';
import { eq, count } from 'drizzle-orm';
import { sql as rawSql } from 'drizzle-orm';
import { db } from '../src/db/client';
import { diaryEntries } from '../src/db/schema';

export async function createUser(): Promise<string> {
  const id = randomUUID();
  await db.execute(rawSql`insert into auth.users (id, email) values (${id}, ${`${id}@test.local`})`);
  return id;
}

export async function countEntries(userId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(diaryEntries).where(eq(diaryEntries.userId, userId));
  return row?.n ?? 0;
}

export async function createTrade(userId: string): Promise<string> {
  const [row] = await db
    .insert(diaryEntries)
    .values({
      userId,
      type: 'trade',
      instrument: 'DAX',
      data: { direction: 'long', entry: 18450, stop: 18420, take: null, reason: null, emotion: null },
    })
    .returning({ id: diaryEntries.id });
  if (!row) throw new Error('trade not created');
  return row.id;
}