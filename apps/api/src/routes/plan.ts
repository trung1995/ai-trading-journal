import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { SECTION_KEYS, PlanSectionInput } from '@journal/shared';
import { getPlan, upsertPlanSection } from '../db/plan';
import { parseInput } from '../errors';

const Params = z.object({ sectionKey: z.enum(SECTION_KEYS) });

export const planRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/plan', async (request) => {
    const rows = await getPlan(request.userId);
    const byKey = new Map(rows.map(r => [r.sectionKey, r]));

    return {
      sections: SECTION_KEYS.map(sectionKey => ({
        sectionKey,
        content: byKey.get(sectionKey)?.content ?? null,
        updatedAt: byKey.get(sectionKey)?.updatedAt ?? null,
      }))
    }
  })

  app.put('/api/plan/:sectionKey', async (request, reply) => {
    const params = parseInput(Params, request.params);

    const body = parseInput(PlanSectionInput, request.body);

    return upsertPlanSection(request.userId, params.sectionKey, body);
  })
}