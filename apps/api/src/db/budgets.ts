import { and, eq, lt, sql, gte } from 'drizzle-orm';
import { db } from './client';
import { inviteCodes, userBudgets, usageEvents, USAGE_FEATURES } from './schema';

export type Budget = { limitMicroUsd: number | null; demo: boolean };

export async function getBudget(userId: string): Promise<Budget | null> {
  const [row] = await db
    .select({ limitMicroUsd: userBudgets.limitMicroUsd, demo: userBudgets.demo })
    .from(userBudgets)
    .where(eq(userBudgets.userId, userId));
  return row ?? null;
}

// Redeems one use of the code and creates the budget in one transaction.
// UPDATE ... WHERE used_count < max_uses runs under a row lock, so a single-use code activates exactly one user.
export async function activate(userId: string, rawCode: string): Promise<Budget | null> {
  const code = rawCode.trim().toUpperCase(); // same normalization as the sign-up hook
  return db.transaction(async (tx) => {
    const [invite] = await tx
      .update(inviteCodes)
      .set({ usedCount: sql`${inviteCodes.usedCount} + 1` })
      .where(and(eq(inviteCodes.code, code), lt(inviteCodes.usedCount, inviteCodes.maxUses)))
      .returning({ budgetMicroUsd: inviteCodes.budgetMicroUsd });
    if (!invite) return null;

    const [row] = await tx
      .insert(userBudgets)
      .values({ userId, limitMicroUsd: invite.budgetMicroUsd, inviteCode: code })
      .returning({ limitMicroUsd: userBudgets.limitMicroUsd, demo: userBudgets.demo });
    return row ?? null;
  });
}

export type UsageFeature = (typeof USAGE_FEATURES)[number];
export type UsageEvent = { userId: string; feature: UsageFeature; model: string; costMicroUsd: number };

export async function recordUsage(event: UsageEvent): Promise<void> {
  await db.insert(usageEvents).values(event);
}

export async function spentMicroUsd(userId: string): Promise<number> {
  // sum(bigint) is numeric in Postgres, which the driver returns as a string: map it to a number.
  const [row] = await db
    .select({ total: sql`coalesce(sum(${usageEvents.costMicroUsd}), 0)`.mapWith(Number) })
    .from(usageEvents)
    .where(eq(usageEvents.userId, userId));
  return row?.total ?? 0;
}

// Spending of all demo sandboxes over the last 24 hours, for the shared daily cap.
export async function demoSpentMicroUsd(since: Date): Promise<number> {
  const [row] = await db
    .select({ total: sql`coalesce(sum(${usageEvents.costMicroUsd}), 0)`.mapWith(Number) })
    .from(usageEvents)
    .innerJoin(userBudgets, eq(userBudgets.userId, usageEvents.userId))
    .where(and(eq(userBudgets.demo, true), gte(usageEvents.createdAt, since)));
  return row?.total ?? 0;
}