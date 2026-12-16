import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { ApiErrorBody, UsageSummary, type SectionKey } from '@journal/shared';
import { buildApp } from '../app';
import { db, sql } from '../db/client';
import { inviteCodes } from '../db/schema';
import { upsertPlanSection } from '../db/plan';
import type { EvaluatePlanDeps } from '../mentor/evaluatePlan';
import type { EvaluateFn } from '../ai/planEvaluation';
import { testJwks, tokenFor } from '../../test/auth';
import { addUsage, createInvite, createUser } from '../../test/db';

// A paid feature with a known price: one plan evaluation costs $0.001 = 1 000 micro-USD.
const evaluate = vi.fn<EvaluateFn>(async ({ sections }) => ({
  evaluations: sections.map((s) => ({ sectionKey: s.sectionKey, verdict: 'needs_work', comment: 'Fine.', sources: [] })),
  costUsd: 0.001,
}));
const mentor: EvaluatePlanDeps = {
  rewrite: async () => ({ queries: new Map<SectionKey, string>(), costUsd: 0 }),
  embed: async (values) => ({ embeddings: values.map(() => [0.1, 0.2]), tokens: 0 }),
  search: async () => [],
  evaluate,
};

describe('invites and AI budget', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp({ jwks: testJwks, planMentor: mentor });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await sql.end();
  });

  const usage = async (userId: string, inviteCode?: string) =>
    app.inject({ method: 'GET', url: '/api/usage', headers: { authorization: `Bearer ${await tokenFor(userId, { inviteCode })}` } });
  const evaluatePlan = async (userId: string) =>
    app.inject({ method: 'POST', url: '/api/plan/evaluate', headers: { authorization: `Bearer ${await tokenFor(userId)}` } });
  const errorCode = (body: string) => ApiErrorBody.parse(JSON.parse(body)).error.code;

  it('activates a new account with its invite code and gives it the code budget', async () => {
    const code = await createInvite({ budgetMicroUsd: 500_000 });
    const user = await createUser({ activated: false });

    const res = await usage(user, ` ${code.toLowerCase()} `);

    expect(res.statusCode).toBe(200);
    expect(UsageSummary.parse(res.json())).toEqual({ spentMicroUsd: 0, limitMicroUsd: 500_000 });
    const [invite] = await db.select().from(inviteCodes).where(eq(inviteCodes.code, code));
    expect(invite?.usedCount).toBe(1);
  });

  it('rejects an account without an invite code', async () => {
    const res = await usage(await createUser({ activated: false }));

    expect(res.statusCode).toBe(403);
    expect(errorCode(res.body)).toBe('not_activated');
  });

  it('activates only one account with a single-use code', async () => {
    const code = await createInvite();

    const first = await usage(await createUser({ activated: false }), code);
    const second = await usage(await createUser({ activated: false }), code);

    expect([first.statusCode, second.statusCode]).toEqual([200, 403]);
  });

  it('serves parallel first requests of a new account', async () => {
    const code = await createInvite();
    const user = await createUser({ activated: false });

    const results = await Promise.all([usage(user, code), usage(user, code), usage(user, code)]);

    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
  });

  it('records the price of a paid call', async () => {
    const user = await createUser({ limitMicroUsd: 500_000 });
    await upsertPlanSection(user, 'risk', { text: 'Risk 1% per trade' });

    expect((await evaluatePlan(user)).statusCode).toBe(200);

    expect(UsageSummary.parse((await usage(user)).json())).toEqual({ spentMicroUsd: 1_000, limitMicroUsd: 500_000 });
  });

  it('refuses a paid call once the budget is spent, without calling the model', async () => {
    const user = await createUser({ limitMicroUsd: 1_000 });
    await upsertPlanSection(user, 'risk', { text: 'Risk 1% per trade' });
    await addUsage(user, 1_000);
    evaluate.mockClear();

    const res = await evaluatePlan(user);

    expect(res.statusCode).toBe(429);
    expect(errorCode(res.body)).toBe('quota_exceeded');
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('never limits an account without a limit', async () => {
    const user = await createUser(); // limit null, like the owner
    await upsertPlanSection(user, 'risk', { text: 'Risk 1% per trade' });
    await addUsage(user, 10_000_000);

    expect((await evaluatePlan(user)).statusCode).toBe(200);
  });
});