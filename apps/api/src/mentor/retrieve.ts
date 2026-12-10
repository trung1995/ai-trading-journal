import type { EmbedFn } from '../ai/embeddings';
import type { KnowledgeSource } from '../ai/planEvaluation';
import type { KbHit } from '../db/kb';

export type SearchFn = (embedding: number[], limit: number) => Promise<KbHit[]>;
export type RetrieveDeps = { embed: EmbedFn; search: SearchFn };

export type Retrieved = { knowledge: KnowledgeSource[]; embeddingTokens: number };

// Top-k chunks per query; a chunk found by several queries is sent to the model once.
export async function retrieveKnowledge(queries: string[], deps: RetrieveDeps, topK = 3): Promise<Retrieved> {
  if (queries.length === 0) return { knowledge: [], embeddingTokens: 0 };

  const { embeddings, tokens } = await deps.embed(queries);
  const hits = (await Promise.all(embeddings.map((e) => deps.search(e, topK)))).flat();
  const unique = new Map<string, KbHit>(hits.map((h) => [h.chunkId, h]));

  // Short ids are easier for the model than uuids and cost fewer tokens.
  const knowledge = [...unique.values()].map((h, i) => ({
    id: `kb-${i + 1}`,
    title: h.title,
    heading: h.heading,
    content: h.content,
  }));
  return { knowledge, embeddingTokens: tokens };
}