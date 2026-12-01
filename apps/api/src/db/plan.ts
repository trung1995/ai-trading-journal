import { eq } from 'drizzle-orm';
import type { SectionKey, PlanSectionInput } from '@journal/shared';
import { db } from './client';
import { planSections } from './schema';

export async function getPlan(userId: string) {
  return db.select({ sectionKey: planSections.sectionKey, content: planSections.content, updatedAt: planSections.updatedAt })
    .from(planSections)
    .where(eq(planSections.userId, userId));
}

export async function upsertPlanSection(userId: string, sectionKey: SectionKey, content: PlanSectionInput) {
  const [row] = await db.insert(planSections)
    .values({ userId, sectionKey, content })
    .onConflictDoUpdate({
      target: [planSections.userId, planSections.sectionKey],
      set: { content, updatedAt: new Date() },
    }).returning()
  return row;
};
