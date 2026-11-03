import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { badRequest } from '../http';
import { DiaryEntryInput } from '@journal/shared';
import { createDiaryEntry, listDiaryEntries } from '../db/diary';

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  before: z.coerce.date().optional(),
});

export const diaryRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/diary', async (request, reply) => {
    const query = ListQuery.safeParse(request.query);
    if (!query.success) return badRequest(reply, query.error);

    return { entries: await listDiaryEntries(request.userId, query.data) };
  })

  app.post('/api/diary', async (request, reply) => {
    const body = DiaryEntryInput.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);

    const entry = await createDiaryEntry(request.userId, body.data);
    return reply.code(201).send(entry);
  });
}