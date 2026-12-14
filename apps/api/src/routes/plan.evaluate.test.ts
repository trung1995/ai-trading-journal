import { afterAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { PlanEvaluation, type SectionKey } from '@journal/shared';
import { buildApp } from '../app';
import { sql } from '../db/client';
import { upsertPlanSection } from '../db/plan';
import type { EvaluatePlanDeps } from '../mentor/evaluatePlan';
import type { RewriteFn } from '../ai/queryRewrite';
import type { EmbedFn } from '../ai/embeddings';
import type { EvaluateFn } from '../ai/planEvaluation';
import type { KbHit } from '../db/kb';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser } from '../../test/db';
import type { SearchFn } from '../mentor/retrieve';

const HIT: KbHit = {
  chunkId: randomUUID(),
  slug: 'risk-management',
  title: 'Risk management',
  heading: 'Position size',
  content: 'Risk no more than 1–2% per trade.',
  similarity: 0.6,
};

function fakeMentor(overrides: Partial<EvaluatePlanDeps> = {}) {
  const mentor = {
    rewrite: vi.fn<RewriteFn>(async (sections) => ({
      queries: new Map<SectionKey, string>(sections.map((s): [SectionKey, string] => [s.sectionKey, `query ${s.sectionKey}`])),
      costUsd: 0,
    })),
    embed: vi.fn<EmbedFn>(async (values) => ({ embeddings: values.map(() => [0.1, 0.2]), tokens: values.length })),
    search: vi.fn<SearchFn>(async () => [HIT]),
    // kb-1 is the only chunk we send; kb-999 is an invented id that must be dropped.
    evaluate: vi.fn<EvaluateFn>(async ({ sections }) => ({
      evaluations: sections.map((s) => ({ sectionKey: s.sectionKey, verdict: 'needs_work', comment: 'Too risky.', sources: ['kb-1', 'kb-999'] })),
      costUsd: 0.001,
    })),
  };
  return { ...mentor, ...overrides };
}

async function setup(mentor: EvaluatePlanDeps) {
  const app = buildApp({ jwks: testJwks, planMentor: mentor });
  await app.ready();
  const user = await createUser();
  const headers = { authorization: `Bearer ${await tokenFor(user)}` };
  const evaluate = () => app.inject({ method: 'POST', url: '/api/plan/evaluate', headers });
  return { app, user, evaluate };
}

describe('POST /api/plan/evaluate', () => {
  afterAll(async () => {
    await sql.end();
  });

  it('evaluates filled sections and keeps only citations the server actually sent', async () => {
    const mentor = fakeMentor();
    const { app, user, evaluate } = await setup(mentor);
    await upsertPlanSection(user, 'risk', { text: 'Risk 5% per trade' });

    const res = await evaluate();

    expect(res.statusCode).toBe(200);
    const body = PlanEvaluation.parse(res.json());
    expect(body.sections.map((s) => s.sectionKey)).toEqual(['market', 'session', 'setups', 'risk', 'stop_rules', 'psychology']);
    expect(body.sections.find((s) => s.sectionKey === 'risk')).toEqual({
      sectionKey: 'risk',
      verdict: 'needs_work',
      comment: 'Too risky.',
      citations: [{ title: HIT.title, heading: HIT.heading, quote: HIT.content }],
    });
    expect(body.sections.filter((s) => s.verdict === 'empty')).toHaveLength(5);
    await app.close();
  });

  it('does not call any model when the plan is empty', async () => {
    const mentor = fakeMentor();
    const { app, evaluate } = await setup(mentor);

    const res = await evaluate();

    expect(res.statusCode).toBe(200);
    expect(PlanEvaluation.parse(res.json()).sections.every((s) => s.verdict === 'empty')).toBe(true);
    expect(mentor.rewrite).not.toHaveBeenCalled();
    expect(mentor.embed).not.toHaveBeenCalled();
    expect(mentor.evaluate).not.toHaveBeenCalled();
    await app.close();
  });

  it('falls back to the original texts when query rewriting fails', async () => {
    const mentor = fakeMentor({
      rewrite: vi.fn<RewriteFn>(async () => {
        throw new Error('timeout');
      }),
    });
    const { app, user, evaluate } = await setup(mentor);
    await upsertPlanSection(user, 'risk', { text: 'Risk 5% per trade' });

    const res = await evaluate();

    expect(res.statusCode).toBe(200);
    expect(mentor.embed).toHaveBeenCalledWith(['Risk 5% per trade']);
    await app.close();
  });

  it('returns 502 when the main model call fails', async () => {
    const mentor = fakeMentor({
      evaluate: vi.fn<EvaluateFn>(async () => {
        throw new Error('provider down');
      }),
    });
    const { app, user, evaluate } = await setup(mentor);
    await upsertPlanSection(user, 'risk', { text: 'Risk 5% per trade' });

    const res = await evaluate();

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ error: { code: 'upstream_failed' } });
    await app.close();
  });
});