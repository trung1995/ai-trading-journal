import { z } from 'zod';

const base = { occurredAt: z.coerce.date().optional() };

const PreSession = z.object({
  type: z.literal('pre_session'), ...base,
  mood: z.string().max(200),
  plan: z.string().max(2000),
  levels: z.array(z.number()).max(20),
});

const Trade = z.object({
  type: z.literal('trade'), ...base,
  instrument: z.string().min(1).max(20),
  direction: z.enum(['long', 'short']),
  entry: z.number(),
  stop: z.number(),
  take: z.number().nullable(),
  resultPoints: z.number().nullable(),
  reason: z.string().max(1000).optional(),
  emotion: z.string().max(100).optional(),
});

const PostSession = z.object({
  type: z.literal('post_session'), ...base,
  summary: z.string().max(2000),
  violations: z.array(z.string().max(200)).max(20)
})

export const DiaryEntryInput = z.discriminatedUnion('type', [PreSession, Trade, PostSession]);
export type DiaryEntryInput = z.infer<typeof DiaryEntryInput>;

export const PlanSectionInput = z.object({ text: z.string().max(5000) });
export type PlanSectionInput = z.infer<typeof PlanSectionInput>;