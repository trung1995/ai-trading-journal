import 'dotenv/config';
import { embedMany, cosineSimilarity } from 'ai';
import { openai } from '@ai-sdk/openai';

const model = openai.embedding('text-embedding-3-small');
const PRICE_PER_MILLION_USD = 0.02;

type Doc = { section: string; text: string };
type Hit = { doc: Doc; score: number };

const PLAN: readonly { section: string; rules: readonly string[] }[] = [
  { section: 'Рынки и инструменты', rules: ['Торгую только DAX и EURUSD', 'Криптовалюту не торгую'] },
  { section: 'Сессии', rules: ['Торгую с 08:00 до 12:00 по Киеву', 'Не торгую за 15 минут до важных новостей'] },
  { section: 'Сетапы', rules: ['Вход на пробое уровня только по закрытию свечи M15', 'Отбой от уровня с подтверждением объёмом'] },
  {
    section: 'Риск-менеджмент',
    rules: [
      'Риск не больше 1% депозита на сделку',
      'Дневной лимит убытка 3%',
      'Не больше 3 сделок в день',
      'Не переносить стоп-лосс дальше от цены',
      'Переносить стоп в безубыток после +20 пунктов',
    ],
  },
  { section: 'Правила остановки', rules: ['После двух убыточных сделок подряд заканчиваю день', 'Если нарушил правило — перерыв 30 минут'] },
  { section: 'Психология', rules: ['Не торгую уставшим или злым', 'Не отыгрываюсь после убытка'] },
];

const QUERIES: readonly string[] = [
  'сдвинул стоп дальше, надеялся на разворот', // синонимы
  'moved my stop loss further away', // английский
  'зашёл до закрытия свечи, спешил', // сетап
  'после двух минусов решил отыграться', // две секции сразу
  'открыл позицию по биткоину', // «биткоин» ≠ «криптовалюта» по словам
  'утром выпил кофе, настроение хорошее', // не связано с планом
];

function topK(query: number[], docs: readonly Doc[], vectors: number[][], k: number): Hit[] {
  return docs
    .map((doc, i) => ({ doc, score: cosineSimilarity(query, vectors[i]) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

function print(title: string, hits: Hit[], label: (d: Doc) => string): void {
  console.log(`  ${title}:`);
  for (const { doc, score } of hits) console.log(`    ${score.toFixed(3)}  ${label(doc)}`);
}

async function main(): Promise<void> {
  const sectionDocs: Doc[] = PLAN.map((s) => ({ section: s.section, text: `${s.section}: ${s.rules.join('. ')}` }));
  const ruleDocs: Doc[] = PLAN.flatMap((s) => s.rules.map((rule) => ({ section: s.section, text: rule })));

  const [sections, rules, queries] = await Promise.all([
    embedMany({ model, values: sectionDocs.map((d) => d.text) }),
    embedMany({ model, values: ruleDocs.map((d) => d.text) }),
    embedMany({ model, values: [...QUERIES] }),
  ]);

  QUERIES.forEach((q, i) => {
    console.log(`\n▶ ${q}`);
    print('по секциям', topK(queries.embeddings[i], sectionDocs, sections.embeddings, 2), (d) => d.section);
    print('по правилам', topK(queries.embeddings[i], ruleDocs, rules.embeddings, 3), (d) => d.text);
  });

  const tokens = sections.usage.tokens + rules.usage.tokens + queries.usage.tokens;
  console.log(`\nТокенов: ${tokens}, ≈ $${((tokens / 1_000_000) * PRICE_PER_MILLION_USD).toFixed(6)}`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});