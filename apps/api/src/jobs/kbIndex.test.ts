import { beforeEach, describe, expect, it, vi, afterAll } from 'vitest';
import { UnrecoverableError } from 'bullmq';
import { eq, like } from 'drizzle-orm';
import { db } from '../db/client';
import { EMBEDDING_DIMENSIONS, kbChunks, kbDocuments } from '../db/schema';
import { upsertKbDocument } from '../db/kb';
import { contentHash } from '../kb/chunk';
import type { EmbedFn } from '../ai/embeddings';
import { processKbIndex } from './kbIndex';

const DOC = '# Test doc\n\n## First\nAlpha.\n\n## Second\nBeta.';

const fakeEmbed = vi.fn<EmbedFn>(async (values) => ({
  embeddings: values.map(() => Array.from({ length: EMBEDDING_DIMENSIONS }, () => Math.random())),
  tokens: values.length * 10,
}));

function seed(content: string, slug = `test-${crypto.randomUUID()}`) {
  return upsertKbDocument({ slug, title: 'Test doc', content, contentHash: contentHash(content) });
}

async function headingsOf(documentId: string): Promise<string[]> {
  const rows = await db.select().from(kbChunks).where(eq(kbChunks.documentId, documentId));
  return rows.map((r) => r.heading).sort();
}

describe('processKbIndex', () => {
  beforeEach(() => {
    fakeEmbed.mockClear();
  });

  afterAll(async () => {
    await db.delete(kbDocuments).where(like(kbDocuments.slug, 'test-%'));
  });

  it('stores one chunk per section and marks the document ready', async () => {
    const doc = await seed(DOC);
    const outcome = await processKbIndex({ documentId: doc.id, contentHash: doc.contentHash }, { embed: fakeEmbed });

    expect(outcome).toEqual({ status: 'indexed', chunks: 2, tokens: 20 });
    expect(await headingsOf(doc.id)).toEqual(['First', 'Second']);
    const [saved] = await db.select().from(kbDocuments).where(eq(kbDocuments.id, doc.id));
    expect(saved).toMatchObject({ status: 'ready', chunkCount: 2, indexedHash: doc.contentHash });
  });

  it('does not call the model again for an already indexed version', async () => {
    const doc = await seed(DOC);
    const job = { documentId: doc.id, contentHash: doc.contentHash };
    await processKbIndex(job, { embed: fakeEmbed });

    expect(await processKbIndex(job, { embed: fakeEmbed })).toEqual({ status: 'already_indexed' });
    expect(fakeEmbed).toHaveBeenCalledTimes(1);
  });

  it('replaces chunks without duplicates when the content changes', async () => {
    const doc = await seed(DOC);
    await processKbIndex({ documentId: doc.id, contentHash: doc.contentHash }, { embed: fakeEmbed });

    const v2 = await seed('# Test doc\n\n## Only\nGamma.', doc.slug);
    expect(v2.status).toBe('pending');
    await processKbIndex({ documentId: doc.id, contentHash: v2.contentHash }, { embed: fakeEmbed });

    expect(await headingsOf(doc.id)).toEqual(['Only']);
  });

  it('skips a job for an outdated version without calling the model', async () => {
    const doc = await seed(DOC);
    await seed('# Test doc\n\n## New\nDelta.', doc.slug);

    const outcome = await processKbIndex({ documentId: doc.id, contentHash: doc.contentHash }, { embed: fakeEmbed });
    expect(outcome).toEqual({ status: 'superseded' });
    expect(fakeEmbed).not.toHaveBeenCalled();
  });

  it('fails permanently on a document without a title', async () => {
    const doc = await seed('## No title\ntext');
    await expect(
      processKbIndex({ documentId: doc.id, contentHash: doc.contentHash }, { embed: fakeEmbed }),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });
});