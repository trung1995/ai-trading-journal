import 'dotenv/config';
import { buildTradeReview } from '../src/mentor/reviewTrade';
import { rewriteTexts, type SectionText } from '../src/ai/queryRewrite';
import { embedTexts } from '../src/ai/embeddings';
import { reviewTrade } from '../src/ai/tradeReview';
import { searchKb } from '../src/db/kb';
import { sql } from '../src/db/client';
import type { TradeForReview } from '../src/mentor/tradeContext';
import type { DayFacts } from '@journal/shared';

const DAY: DayFacts = { date: '2026-12-11', tradeNumber: 4, pointsBefore: -60, instruments: 3 };

// The plan and notes are in the user's language: Russian here is intentional test input.
const PLAN: SectionText[] = [
  { sectionKey: 'setups', text: 'Пробой уровня: вход только после закрытия свечи M15 за уровнем' },
  { sectionKey: 'risk', text: 'Риск до 5% на сделку' },
  { sectionKey: 'market', text: 'BTC' },
  { sectionKey: 'stop_rules', text: 'Не больше 3 сделок в день. После -50 пунктов за день заканчиваю торговлю' },
];

const TRADE: TradeForReview = {
  instrument: 'BTC',
  direction: 'long',
  entry: 18450,
  stop: 18420,
  take: 18510,
  resultPoints: -30,
  reason: 'вошёл на пробое, не дождался закрытия свечи',
  emotion: 'спешка, боялся упустить движение',
};

const result = await buildTradeReview(TRADE, PLAN, {
  rewrite: rewriteTexts,
  embed: embedTexts,
  search: searchKb,
  review: reviewTrade,
}, DAY);
console.dir(result, { depth: null });
await sql.end();