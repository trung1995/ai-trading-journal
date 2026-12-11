# Retrieval eval

Measures how well KB search finds the right section, separately from answer generation.

## Run

```bash
pnpm tsx scripts/retrieval-eval.ts
```

Uses `DATABASE_URL` (the KB must be indexed there) and `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`.

## Golden set

`golden.json`: 18 cases — 15 with an answer (9 RU, 6 EN, one per KB section) and 3 with no answer in the KB.
Each case: `{ query, lang, expected: ["slug#heading", ...] }`. A query may have several correct sections.

## Metrics

- **Recall@k** — share of queries where a correct section is in the top k.
- **MRR@3** — mean of 1/rank of the first correct section (0 if not in the top 3).
- **Threshold check** — lowest similarity of a correct top-3 hit vs. highest top-1 similarity of a no-answer query.

## Results (2026-12-11, 15 chunks, text-embedding-3-small)

| Strategy | Queries | R@1 | R@3 | R@5 | MRR@3 |
|---|---|---|---|---|---|
| as is | all (15) | 0.87 | 1.00 | 1.00 | 0.92 |
| as is | ru (9) | 0.78 | 1.00 | 1.00 | 0.87 |
| as is | en (6) | 1.00 | 1.00 | 1.00 | 1.00 |
| rewritten | all (15) | 0.87 | 1.00 | 1.00 | 0.93 |
| rewritten | ru (9) | 0.78 | 1.00 | 1.00 | 0.89 |
| rewritten | en (6) | 1.00 | 1.00 | 1.00 | 1.00 |

Threshold check: as is 0.21 vs 0.32; rewritten 0.46 vs 0.53.

## Findings

1. **A wrong label looked like a regression.** The first run showed rewriting hurting RU recall. The miss was a golden-set error (a "rushed entry" query labeled as a breakout). After fixing the label, both strategies are equal. Review the label before fixing the system.
2. **Rewriting gives no benefit on clean queries.** The embedding model is multilingual and matches RU queries to EN content on its own. Rewriting costs an LLM call (1–5 s), is non-deterministic between runs, and can add meaning the user did not say.
3. **A similarity threshold cannot detect "no answer".** Correct and no-answer scores overlap in both strategies. "No basis" must be decided by the model (`no_basis` in the prompt), not by a number.
4. **The set is small.** One case changes a metric by ~0.07. Treat results as signals.

## Decision

Keep query rewriting for now. Add 5–10 realistic, noisy queries (voice-transcript style) and re-run. If rewriting still shows no gain, remove it.

## Notes

- Searches run sequentially: 18 parallel vector queries reset the Supabase pooler connection (`ECONNRESET`).