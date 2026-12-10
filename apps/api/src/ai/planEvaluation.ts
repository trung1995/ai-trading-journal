import { readFile } from 'node:fs/promises';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import { SECTION_TOPICS, type SectionKey } from '@journal/shared';
import { models, MODEL_ID } from './models';
import { calculateCost, fromAiSDK } from '../cost';
import type { SectionText } from './queryRewrite';

const SYSTEM = await readFile(new URL('../../prompts/plan-evaluation.md', import.meta.url), 'utf-8');

export type KnowledgeSource = { id: string; title: string; heading: string; content: string };
export type ModelVerdict = 'solid' | 'needs_work' | 'no_basis';
export type ModelEvaluation = { sectionKey: SectionKey; verdict: ModelVerdict; comment: string; sources: string[] };
export type EvaluateInput = { sections: SectionText[]; knowledge: KnowledgeSource[] };
export type EvaluateResult = { evaluations: ModelEvaluation[]; costUsd: number | null };
export type EvaluateFn = (input: EvaluateInput) => Promise<EvaluateResult>;

type NonEmpty<T> = [T, ...T[]];

export function nonEmpty<T>(items: T[]): NonEmpty<T> | null {
  const [first, ...rest] = items;
  return first === undefined ? null : [first, ...rest];
}

// Built per request: the model may only cite the ids we actually sent (constrained decoding).
function evaluationSchema(keys: NonEmpty<SectionKey>, ids: NonEmpty<string>) {
  return z.object({
    sections: z.array(
      z.object({
        sectionKey: z.enum(keys),
        verdict: z.enum(['solid', 'needs_work', 'no_basis']),
        comment: z.string().describe("1–3 sentences in the plan's language"),
        sources: z.array(z.enum(ids)).max(3).describe('Ids of the <source> blocks that support the comment'),
      }),
    ),
  });
}

function renderPrompt({ sections, knowledge }: EvaluateInput): string {
  const plan = sections.map((s) => `<section key="${s.sectionKey}" topic="${SECTION_TOPICS[s.sectionKey]}">\n${s.text}\n</section>`).join('\n');
  const kb = knowledge
    .map((k) => `<source id="${k.id}" title="${k.title} › ${k.heading}">\n${k.content}\n</source>`)
    .join('\n');
  return `<plan>\n${plan}\n</plan>\n<knowledge>\n${kb}\n</knowledge>`;
}

export const evaluatePlanSections: EvaluateFn = async (input) => {
  const keys = nonEmpty(input.sections.map((s) => s.sectionKey));
  if (!keys) return { evaluations: [], costUsd: null };

  // Nothing retrieved at all: there is nothing to ground a comment on, so don't call the model.
  const ids = nonEmpty(input.knowledge.map((k) => k.id));
  if (!ids) {
    return {
      evaluations: keys.map((sectionKey) => ({ sectionKey, verdict: 'no_basis', comment: '', sources: [] })),
      costUsd: null,
    };
  }

  const { output, usage } = await generateText({
    model: models.coach,
    output: Output.object({ schema: evaluationSchema(keys, ids) }),
    system: SYSTEM,
    prompt: renderPrompt(input),
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(45_000),
  });
  return { evaluations: output.sections, costUsd: calculateCost(MODEL_ID, fromAiSDK(usage)) };
};