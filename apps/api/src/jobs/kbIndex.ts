import { UnrecoverableError } from 'bullmq';
import { KbIndexJob } from '../queue/kbIndex';
import { embeddingInput, parseMarkdown, type ParsedDocument } from '../kb/chunk';
import { getKbDocument, markKbIndexing, replaceKbChunks, StaleIndexError } from '../db/kb';
import { EMBEDDING_MODEL_ID, type EmbedFn } from '../ai/embeddings';
import { isPermanentError } from './errors';

export type KbIndexDeps = { embed: EmbedFn };

export type KbIndexOutcome =
  | { status: 'indexed'; chunks: number; tokens: number }
  | { status: 'already_indexed' }
  | { status: 'superseded' }
  | { status: 'document_gone' };

export async function processKbIndex(raw: unknown, deps: KbIndexDeps): Promise<KbIndexOutcome> {
  const job = KbIndexJob.parse(raw);

  const doc = await getKbDocument(job.documentId);
  if (!doc) return { status: 'document_gone' };
  // A newer version was uploaded; its own job will index it.
  if (doc.contentHash !== job.contentHash) return { status: 'superseded' };
  // Fast path: this version is already indexed (for example, the job ran twice).
  if (doc.status === 'ready' && doc.indexedHash === doc.contentHash) return { status: 'already_indexed' };

  const parsed = parseOrFail(doc.content);
  await markKbIndexing(doc.id);

  try {
    const { embeddings, tokens } =
      parsed.chunks.length === 0
        ? { embeddings: [], tokens: 0 }
        : await deps.embed(parsed.chunks.map((c) => embeddingInput(parsed.title, c)));

    const chunks = parsed.chunks.map((chunk, i) => {
      const embedding = embeddings[i];
      if (!embedding) throw new Error(`Missing embedding for chunk ${i}`);
      return { ...chunk, embedding };
    });

    await replaceKbChunks(doc.id, doc.contentHash, EMBEDDING_MODEL_ID, chunks);
    return { status: 'indexed', chunks: chunks.length, tokens };
  } catch (err) {
    if (err instanceof StaleIndexError) return { status: 'superseded' };
    if (err instanceof Error && isPermanentError(err)) throw new UnrecoverableError(err.message);
    throw err;
  }
}

// A broken document won't fix itself on retry: fail at once instead of spending 4 attempts.
function parseOrFail(content: string): ParsedDocument {
  try {
    return parseMarkdown(content);
  } catch (err) {
    throw new UnrecoverableError(err instanceof Error ? err.message : 'Invalid markdown');
  }
}