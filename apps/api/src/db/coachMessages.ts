import { db } from './client';
import { coachMessages, type CoachMessageData } from './schema';
import type { Usage } from '../cost';

type NewCoachMessage = {
  conversationId: string,
  role: 'user' | 'assistant' | 'tool';
  content: string;
  data: CoachMessageData;
  model?: string;
  usage?: Usage;
  costUsd?: number | null;
  latencyMs?: number;
};

export async function logCoachMessages(userId: string, rows: NewCoachMessage[]) {
  if (rows.length === 0) return;
  await db.insert(coachMessages).values(
    rows.map((r) => ({
      userId,
      conversationId: r.conversationId,
      role: r.role,
      content: r.content,
      data: r.data,
      model: r.model,
      inputTokens: r.usage?.input,
      outputTokens: r.usage?.output,
      cachedReadTokens: r.usage?.cacheRead,
      cachedWriteTokens: r.usage?.cacheWrite,
      costUsd: r.costUsd == null ? null : String(r.costUsd),
      latencyMs: r.latencyMs,
    }))
  );
}