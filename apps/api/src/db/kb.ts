import { and, eq, sql, cosineDistance } from 'drizzle-orm';
import { db } from './client';
import { kbChunks, kbDocuments } from './schema';

export type KbDocument = typeof kbDocuments.$inferSelect;
export type NewKbChunk = { position: number; heading: string; content: string; embedding: number[] };

export class StaleIndexError extends Error {}

type UpsertInput = { slug: string; title: string; content: string; contentHash: string };

// Insert a document or update its content. Status goes back to 'pending' only when the content changed.
export async function upsertKbDocument(input: UpsertInput): Promise<KbDocument> {
  const [row] = await db
    .insert(kbDocuments)
    .values(input)
    .onConflictDoUpdate({
      target: kbDocuments.slug,
      set: {
        title: input.title,
        content: input.content,
        contentHash: input.contentHash,
        // In ON CONFLICT ... SET, a table column refers to the existing row, before the update.
        status: sql`case when ${kbDocuments.contentHash} = ${input.contentHash} then ${kbDocuments.status} else 'pending' end`,
        updatedAt: sql`now()`,
      },
    })
    .returning();
  if (!row) throw new Error(`Upsert returned no row for ${input.slug}`);
  return row;
}

export async function getKbDocument(id: string): Promise<KbDocument | undefined> {
  const [row] = await db.select().from(kbDocuments).where(eq(kbDocuments.id, id));
  return row;
}

export async function markKbIndexing(id: string): Promise<void> {
  await db
    .update(kbDocuments)
    .set({ status: 'indexing', error: null, updatedAt: sql`now()` })
    .where(eq(kbDocuments.id, id));
}

export async function markKbFailed(id: string, contentHash: string, error: string): Promise<void> {
  await db
    .update(kbDocuments)
    .set({ status: 'failed', error, updatedAt: sql`now()` })
    .where(and(eq(kbDocuments.id, id), eq(kbDocuments.contentHash, contentHash)));
}

// Swap the chunks atomically: search sees either all old chunks or all new ones.
// Embeddings are computed BEFORE this call, so the transaction stays short.
export async function replaceKbChunks(
  documentId: string,
  contentHash: string,
  model: string,
  chunks: NewKbChunk[],
): Promise<void> {
  await db.transaction(async (tx) => {
    // Mark ready only if the document still has the content we indexed.
    // The UPDATE also locks the row, so two workers can't swap chunks of one document at once.
    const updated = await tx
      .update(kbDocuments)
      .set({ status: 'ready', indexedHash: contentHash, chunkCount: chunks.length, error: null, updatedAt: sql`now()` })
      .where(and(eq(kbDocuments.id, documentId), eq(kbDocuments.contentHash, contentHash)))
      .returning({ id: kbDocuments.id });
    if (updated.length === 0) throw new StaleIndexError(`Document ${documentId} changed during indexing`);

    await tx.delete(kbChunks).where(eq(kbChunks.documentId, documentId));
    if (chunks.length > 0) {
      await tx.insert(kbChunks).values(chunks.map((c) => ({ ...c, documentId, embeddingModel: model })));
    }
  });
}

export type KbHit = {
  chunkId: string;
  slug: string;
  title: string;
  heading: string;
  content: string;
  similarity: number;
};

// Nearest chunks by cosine distance; uses the HNSW index (ORDER BY embedding <=> $1).
export async function searchKb(queryEmbedding: number[], limit: number): Promise<KbHit[]> {
  const distance = cosineDistance(kbChunks.embedding, queryEmbedding);
  const rows = await db
    .select({
      chunkId: kbChunks.id,
      slug: kbDocuments.slug,
      title: kbDocuments.title,
      heading: kbChunks.heading,
      content: kbChunks.content,
      similarity: sql<number>`1 - (${distance})`,
    })
    .from(kbChunks)
    .innerJoin(kbDocuments, eq(kbChunks.documentId, kbDocuments.id))
    .orderBy(distance) // ascending distance = most similar first
    .limit(limit);
  return rows.map((r) => ({ ...r, similarity: Number(r.similarity) })); // convert Decimal to number
}