import 'dotenv/config';
import type { SectionKey } from '@journal/shared';
import { evaluatePlan } from '../src/mentor/evaluatePlan';
import { rewriteQueries } from '../src/ai/queryRewrite';
import { embedTexts } from '../src/ai/embeddings';
import { evaluatePlanSections } from '../src/ai/planEvaluation';
import { searchKb } from '../src/db/kb';
import { sql } from '../src/db/client';

// A deliberately weak plan in the user's language (Russian is intentional test input).
const PLAN: Partial<Record<SectionKey, string>> = {
  market: 'DAX и EURUSD',
  setups: 'Пробой уровня: вхожу сразу, как только цена пробила уровень',
  risk: 'Риск 5% на сделку, дневного лимита нет',
  psychology: 'После убытка сразу ищу следующий вход, чтобы отбить',
};

const result = await evaluatePlan(PLAN, {
  rewrite: rewriteQueries,
  embed: embedTexts,
  search: searchKb,
  evaluate: evaluatePlanSections,
});
console.dir(result, { depth: null });
await sql.end();