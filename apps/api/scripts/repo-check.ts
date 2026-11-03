import { env } from '../src/env';
import { upsertPlanSection, getPlan } from '../src/db/plan';
import { createDiaryEntry, listDiaryEntries } from '../src/db/diary';
import { sql } from '../src/db/client';

const u = env!.DEV_USER_ID;

await upsertPlanSection(u, 'risk', { text: '1% risk per trade' });
await upsertPlanSection(u, 'risk', { text: '0.5% risk per trade' });
console.log(await getPlan(u));

await createDiaryEntry(u, {
  type: 'trade', instrument: 'DAX', direction: 'long',
  entry: 18450, stop: 18420, take: null, resultPoints: -30, emotion: 'nervous',
});
console.log(await listDiaryEntries(u));

await sql.end();