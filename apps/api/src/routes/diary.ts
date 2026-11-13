import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { badRequest } from '../http';
import { DiaryEntryInput } from '@journal/shared';
import { createDiaryEntry } from '../db/diary';

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  before: z.coerce.date().optional(),
});

export const diaryRoutes: FastifyPluginAsync = async (app) => {
  const Meta = z.object({ rawTranscript: z.string().max(5000).optional() })

  app.get('/api/diary', async (request, reply) => {
    const body = DiaryEntryInput.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);

    const meta = Meta.safeParse(request.body);
    if (!meta.success) return badRequest(reply, meta.error);

    console.warn('Raw transcript' + meta.data.rawTranscript);

    const entry = await createDiaryEntry(request.userId, body.data, meta.data.rawTranscript);
    return reply.code(201).send(entry);
  })

  app.post('/api/diary', async (request, reply) => {
    const body = DiaryEntryInput.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);

    const entry = await createDiaryEntry(request.userId, body.data);
    return reply.code(201).send(entry);
  });
}