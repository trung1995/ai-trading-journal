import { z } from 'zod';
import { SECTION_KEYS } from './domain';

// 'empty' is set by the server for unfilled sections, the model never returns it.
export const PLAN_VERDICTS = ['solid', 'needs_work', 'no_basis', 'empty'] as const;
export type PlanVerdict = (typeof PLAN_VERDICTS)[number];

export const Citation = z.object({
  title: z.string(),   // document title, e.g. "Risk management"
  heading: z.string(), // section heading, e.g. "Position size"
  quote: z.string(),   // verbatim chunk text from the database, never written by the model
});
export type Citation = z.infer<typeof Citation>;

export const PlanSectionEvaluation = z.object({
  sectionKey: z.enum(SECTION_KEYS),
  verdict: z.enum(PLAN_VERDICTS),
  comment: z.string(),
  citations: z.array(Citation),
});
export type PlanSectionEvaluation = z.infer<typeof PlanSectionEvaluation>;

export const PlanEvaluation = z.object({
  sections: z.array(PlanSectionEvaluation),
});
export type PlanEvaluation = z.infer<typeof PlanEvaluation>;