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