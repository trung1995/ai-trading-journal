import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { badRequest } from '../http';
import { DiaryEntryInput } from '@journal/shared';
import { upsertDiaryEntry, listDiaryEntries } from '../db/diary';

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  before: z.coerce.date().optional(),
});

const IdempotencyHeaders = z.object({
  'idempotency-key': z.string().trim().min(1).max(255),
})

// Sent alongside the entry when it was dictated by voice (apps/web/app/(app)/page.tsx).
const Meta = z.object({ rawTranscript: z.string().max(5000).optional() });

export const diaryRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/diary', async (request, reply) => {
    const query = ListQuery.safeParse(request.query);
    if (!query.success) return badRequest(reply, query.error);

    const entries = await listDiaryEntries(request.userId, query.data);
    return { entries };
  });

  app.post('/api/diary', async (request, reply) => {
    const headers = IdempotencyHeaders.safeParse(request.headers);
    if (!headers.success) return badRequest(reply, headers.error);

    const body = DiaryEntryInput.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);

    const meta = Meta.safeParse(request.body);
    if (!meta.success) return badRequest(reply, meta.error);

    const { entry, created } = await upsertDiaryEntry(
      request.userId,
      body.data,
      headers.data['idempotency-key'],
      meta.data.rawTranscript,
    );
    return reply.code(created ? 201 : 200).send(entry);
  });
};
