import 'dotenv/config';
import { cosineDistance, eq, sql } from 'drizzle-orm';
import { db, sql as client } from '../src/db/client';
import { kbChunks, kbDocuments } from '../src/db/schema';
import { embedTexts } from '../src/ai/embeddings';

const DEFAULT_QUERIES: readonly string[] = [
  'moved my stop further away hoping for a reversal',
  'entered before the candle closed, I was in a hurry',
  'lost twice in a row and wanted to win it back',
  'had a coffee this morning, feeling good',
];

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const queries = args.length > 0 ? args : [...DEFAULT_QUERIES];
  const { embeddings, tokens } = await embedTexts(queries);

  for (const [i, query] of queries.entries()) {
    const vector = embeddings[i];
    if (!vector) continue;
    const distance = cosineDistance(kbChunks.embedding, vector);
    const rows = await db
      .select({
        title: kbDocuments.title,
        heading: kbChunks.heading,
        similarity: sql<number>`1 - (${distance})`,
      })
      .from(kbChunks)
      .innerJoin(kbDocuments, eq(kbChunks.documentId, kbDocuments.id))
      .orderBy(distance) // ascending distance = most similar first
      .limit(3);

    console.log(`\n▶ ${query}`);
    for (const r of rows) console.log(`  ${Number(r.similarity).toFixed(3)}  ${r.title} › ${r.heading}`);
  }
  console.log(`\nQuery tokens: ${tokens}`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => client.end());