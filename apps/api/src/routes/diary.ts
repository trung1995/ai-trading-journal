import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { DiaryEntryInput } from '@journal/shared';
import { upsertDiaryEntry, listDiaryEntries } from '../db/diary';
import { parseInput } from '../errors';
import { decodeCursor } from '../cursor';

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().max(512).optional(),
});

const IdempotencyHeaders = z.object({
  'idempotency-key': z.string().trim().min(1).max(255),
})

// Sent alongside the entry when it was dictated by voice (apps/web/app/(app)/page.tsx).
const Meta = z.object({ rawTranscript: z.string().max(5000).optional() });

export const diaryRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/diary', async (request, reply) => {
    const { limit, cursor } = parseInput(ListQuery, request.query);
    return listDiaryEntries(request.userId, {
      limit,
      cursor: cursor ? decodeCursor(cursor) : undefined,
    });
  });

  app.post('/api/diary', async (request, reply) => {
    const headers = parseInput(IdempotencyHeaders, request.headers);

    const body = parseInput(DiaryEntryInput, request.body);

    const meta = parseInput(Meta, request.body);

    const { entry, created } = await upsertDiaryEntry(
      request.userId,
      body,
      headers['idempotency-key'],
      meta.rawTranscript,
    );
    return reply.code(created ? 201 : 200).send(entry);
  });
};
