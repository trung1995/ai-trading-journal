import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { badRequest } from '../http';
import { DiaryEntryInput } from '@journal/shared';
import { createDiaryEntry, listDiaryEntries } from '../db/diary';

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  before: z.coerce.date().optional(),
});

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
    const body = DiaryEntryInput.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);

    const meta = Meta.safeParse(request.body);
    if (!meta.success) return badRequest(reply, meta.error);

    const entry = await createDiaryEntry(request.userId, body.data, meta.data.rawTranscript);
    return reply.code(201).send(entry);
  });
};
