import { describe, expect, it } from 'vitest';
import type { SectionKey } from '@journal/shared';
import { buildQueries, buildTextQueries, type RewriteTextsFn, type RewriteFn, type SectionText } from './queryRewrite';

// Plan sections are written in the user's language; Russian here is intentional test input.
const SECTIONS: SectionText[] = [
  { sectionKey: 'risk', text: 'Риск 5% на сделку' },
  { sectionKey: 'psychology', text: 'Не отыгрываюсь после убытка' },
];

describe('buildQueries', () => {
  it('uses rewritten queries and falls back for a section the model skipped', async () => {
    const rewrite: RewriteFn = async () => ({
      queries: new Map<SectionKey, string>([['risk', 'risk per trade 5% of account']]),
      costUsd: 0.0001,
    });

    const plan = await buildQueries(SECTIONS, rewrite);

    expect(plan.queries).toEqual(['risk per trade 5% of account', 'Не отыгрываюсь после убытка']);
    expect(plan.rewritten).toBe(true);
  });

  it('falls back to the original texts when rewriting fails', async () => {
    const rewrite: RewriteFn = async () => {
      throw new Error('timeout');
    };

    const plan = await buildQueries(SECTIONS, rewrite);

    expect(plan).toMatchObject({
      queries: ['Риск 5% на сделку', 'Не отыгрываюсь после убытка'],
      rewritten: false,
      error: 'timeout',
    });
  });
});

describe('buildTextQueries', () => {
  it('falls back to the original texts when rewriting fails', async () => {
    const rewrite: RewriteTextsFn = async () => {
      throw new Error('Rewrite returned a different number of queries');
    };
    const plan = await buildTextQueries(['вошёл на пробое'], rewrite);
    expect(plan).toMatchObject({ queries: ['вошёл на пробое'], rewritten: false });
  });
});