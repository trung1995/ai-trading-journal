import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { SECTION_KEYS, PlanSectionInput, SectionKey } from '@journal/shared';
import { getPlan, upsertPlanSection } from '../db/plan';
import { AppError, parseInput } from '../errors';
import { evaluatePlan, type EvaluatePlanDeps } from '../mentor/evaluatePlan';
import { assertWithinBudget, chargeSafely } from '../usage';
import { MODEL_ID } from '../ai/models';

const Params = z.object({ sectionKey: z.enum(SECTION_KEYS) });

export type PlanDeps = { mentor: EvaluatePlanDeps };

export const planRoutes: FastifyPluginAsync<PlanDeps> = async (app, { mentor }) => {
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
  });

  app.put('/api/plan/:sectionKey', async (request, reply) => {
    const params = parseInput(Params, request.params);

    const body = parseInput(PlanSectionInput, request.body);

    return upsertPlanSection(request.userId, params.sectionKey, body);
  });

  app.post('/api/plan/evaluate', {
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, async (request) => {
    const rows = await getPlan(request.userId);
    const plan: Partial<Record<SectionKey, string>> = {};
    for (const row of rows) plan[row.sectionKey] = row.content?.text ?? '';

    await assertWithinBudget(request);

    try {
      const result = await evaluatePlan(plan, mentor);
      await chargeSafely(request.userId, 'plan_eval', MODEL_ID, result.llmCostUsd, request.log);

      if (result.rewriteError) {
        request.log.warn({ err: result.rewriteError }, 'query rewrite failed, searched with original texts');
      }
      if (result.invalidSourceIds.length > 0) {
        request.log.warn({ invalidSourceIds: result.invalidSourceIds }, 'model cited unknown sources');
      }
      // Queries are derived from the user's plan: keep them out of info-level logs.
      request.log.debug({ queries: result.queries }, 'plan evaluation queries');
      request.log.info(
        { rewritten: result.rewritten, llmCostUsd: result.llmCostUsd, embeddingTokens: result.embeddingTokens },
        'plan evaluated',
      );

      return result.evaluation;
    } catch (err) {
      request.log.error({ err }, 'plan evaluation failed');
      throw new AppError(502, 'upstream_failed', 'The mentor is unavailable. Please try again.');
    }
  });
}