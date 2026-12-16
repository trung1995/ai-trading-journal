import { randomUUID } from 'node:crypto';
import { eq, count } from 'drizzle-orm';
import { sql as rawSql } from 'drizzle-orm';
import { db } from '../src/db/client';
import { diaryEntries, inviteCodes, usageEvents, userBudgets } from '../src/db/schema';

type UserOptions = { activated?: boolean; limitMicroUsd?: number | null };
type InviteOptions = { budgetMicroUsd?: number; maxUses?: number };

export async function createUser({ activated = true, limitMicroUsd = null }: UserOptions = {}): Promise<string> {
  const id = randomUUID();
  await db.execute(rawSql`insert into auth.users (id, email) values (${id}, ${`${id}@test.local`})`);
  if (activated) await db.insert(userBudgets).values({ userId: id, limitMicroUsd });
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

export async function createInvite({ budgetMicroUsd = 500_000, maxUses = 1 }: InviteOptions = {}): Promise<string> {
  const code = `TJ-${randomUUID().slice(0, 8).toUpperCase()}`;
  await db.insert(inviteCodes).values({ code, budgetMicroUsd, maxUses });
  return code;
}

export async function addUsage(userId: string, costMicroUsd: number): Promise<void> {
  await db.insert(usageEvents).values({ userId, feature: 'chat', model: 'test', costMicroUsd });
}