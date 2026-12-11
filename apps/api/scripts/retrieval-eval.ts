import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { embedTexts } from '../src/ai/embeddings';
import { rewriteTexts, buildTextQueries } from '../src/ai/queryRewrite';
import { searchKb, type KbHit } from '../src/db/kb';
import { sql } from '../src/db/client';

const t0 = Date.now();
const step = (label: string): void => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${label}`);

const GoldenCase = z.object({
  query: z.string(),
  lang: z.enum(['ru', 'en']),
  expected: z.array(z.string()), // "slug#heading"; empty = nothing relevant in the knowledge base
});
type GoldenCase = z.infer<typeof GoldenCase>;

const K = 5;
const keyOf = (hit: KbHit): string => `${hit.slug}#${hit.heading}`;

type CaseResult = { c: GoldenCase; query: string; hits: KbHit[]; rank: number | null };

// 1-based position of the first expected chunk, or null if it is not in the top K.
function firstRank(hits: KbHit[], expected: string[]): number | null {
  const index = hits.findIndex((h) => expected.includes(keyOf(h)));
  return index === -1 ? null : index + 1;
}

async function run(cases: GoldenCase[], queries: string[], label: string): Promise<CaseResult[]> {
  const { embeddings } = await embedTexts(queries);
  step(`${label}: ${embeddings.length} embeddings`);

  // Sequential on purpose while debugging: kb-search.ts does the same and works.
  const hitLists: KbHit[][] = [];
  for (const [i, e] of embeddings.entries()) {
    hitLists.push(await searchKb(e, K));
    step(`${label}: search ${i + 1}/${embeddings.length}`);
  }

  return cases.map((c, i) => {
    const hits = hitLists[i] ?? [];
    return { c, query: queries[i] ?? c.query, hits, rank: firstRank(hits, c.expected) };
  });
}

function metrics(results: CaseResult[]) {
  const n = results.length;
  const recall = (k: number) => results.filter((r) => r.rank !== null && r.rank <= k).length / n;
  // MRR@3: a chunk below position 3 is never shown to the model, so it counts as 0.
  const mrr3 = results.reduce((sum, r) => sum + (r.rank !== null && r.rank <= 3 ? 1 / r.rank : 0), 0) / n;
  return { n, r1: recall(1), r3: recall(3), r5: recall(5), mrr3 };
}

const fmt = (x: number) => x.toFixed(2);

function printTable(name: string, results: CaseResult[]): void {
  const positive = results.filter((r) => r.c.expected.length > 0);
  for (const [label, subset] of [
    ['all', positive],
    ['ru', positive.filter((r) => r.c.lang === 'ru')],
    ['en', positive.filter((r) => r.c.lang === 'en')],
  ] as const) {
    const m = metrics(subset);
    console.log(`| ${name} | ${label} (${m.n}) | ${fmt(m.r1)} | ${fmt(m.r3)} | ${fmt(m.r5)} | ${fmt(m.mrr3)} |`);
  }
}

function printScores(name: string, results: CaseResult[]): void {
  // Similarity of the correct chunk when it is in the top 3, and of the best chunk for queries with no answer.
  const correct = results.flatMap((r) => (r.rank !== null && r.rank <= 3 ? [r.hits[r.rank - 1]?.similarity ?? 0] : []));
  const negatives = results.filter((r) => r.c.expected.length === 0).map((r) => r.hits[0]?.similarity ?? 0);
  console.log(
    `${name}: lowest correct top-3 similarity ${fmt(Math.min(...correct))}, ` +
      `highest similarity for no-answer queries ${fmt(Math.max(...negatives))}`,
  );
}

function printMisses(name: string, results: CaseResult[]): void {
  for (const r of results.filter((x) => x.c.expected.length > 0 && (x.rank === null || x.rank > 3))) {
    console.log(`  ${name} miss: "${r.c.query}" → "${r.query}"`);
    console.log(`    expected ${r.c.expected.join(', ')}; got ${r.hits.slice(0, 3).map(keyOf).join(' | ')}`);
  }
}

async function main(): Promise<void> {
  step('start');
  const raw: unknown = JSON.parse(await readFile('evals/retrieval/golden.json', 'utf8'));
  const cases = z.array(GoldenCase).parse(raw);
  const original = cases.map((c) => c.query);
  step(`golden set loaded: ${cases.length} cases`);

  const rewritten = await Promise.all(
    original.map(async (q) => (await buildTextQueries([q], rewriteTexts)).queries[0] ?? q),
  );
  step('queries rewritten');

  const asIs = await run(cases, original, 'as-is');
  step('as-is search done');
  const withRewrite = await run(cases, rewritten, 'rewritten');
  step('rewritten search done');

  console.log('| Strategy | Queries | R@1 | R@3 | R@5 | MRR@3 |');
  console.log('|---|---|---|---|---|---|');
  printTable('as is', asIs);
  printTable('rewritten', withRewrite);
  console.log();
  printScores('as is', asIs);
  printScores('rewritten', withRewrite);
  console.log();
  printMisses('as is', asIs);
  printMisses('rewritten', withRewrite);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => sql.end());