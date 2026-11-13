import { tool, type InferUITools, type UIMessage, type UIDataTypes } from 'ai';
import { z } from 'zod';
import { TradeToolInput, PreSessionToolInput, PostSessionToolInput, UpdatePlanInput } from './diary';

const outputOf = <T extends z.ZodType>(saved: T) =>
  z.discriminatedUnion('status', [
    z.object({ status: z.literal('saved'), saved }),
    z.object({ status: z.literal('rejected') }),
  ]);

const confirm = 'The trader will confirm before anything is saved. Only for things that already happened, never for hypothetical questions.';

export const coachTools = {
  add_trade: tool({
    description: `Propose a completed trade for the diary. ${confirm}`,
    inputSchema: TradeToolInput,
    outputSchema: outputOf(TradeToolInput),
  }),
  add_pre_session: tool({
    description: `Propose a pre-session entry: mood, plan for the day, key levels. ${confirm}`,
    inputSchema: PreSessionToolInput,
    outputSchema: outputOf(PreSessionToolInput),
  }),
  add_post_session: tool({
    description: `Propose a session summary: result, rule violations, takeaway. ${confirm}`,
    inputSchema: PostSessionToolInput,
    outputSchema: outputOf(PostSessionToolInput),
  }),
  update_plan: tool({
    description: 'Propose a change to one section of the trading plan. The trader will confirm. Only when the trader explicitly changes a rule.',
    inputSchema: UpdatePlanInput,
    outputSchema: outputOf(UpdatePlanInput),
  }),
}

const savedInput = z.union([TradeToolInput, PreSessionToolInput, PostSessionToolInput, UpdatePlanInput]);

export const CompletedToolPart = z.object({
  type: z.enum(['tool-add_trade', 'tool-add_pre_session', 'tool-add_post_session', 'tool-update_plan']),
  toolCallId: z.string(),
  state: z.literal('output-available'),
  input: savedInput,
  output: z.discriminatedUnion('status', [
    z.object({ status: z.literal('saved'), saved: savedInput }),
    z.object({ status: z.literal('rejected') }),
  ]),
});

export type CoachMetadata = { source?: 'voice' | 'text' };
export type CoachUITools = InferUITools<typeof coachTools>;
export type CoachUIMessage = UIMessage<CoachMetadata, UIDataTypes, CoachUITools>;
export type CoachPart = CoachUIMessage['parts'][number];

export type EntryToolName = 'add_trade' | 'add_pre_session' | 'add_post_session';
export const ENTRY_TOOL_BY_TYPE = {
  trade: 'add_trade',
  pre_session: 'add_pre_session',
  post_session: 'add_post_session'
} as const satisfies Record<string, EntryToolName>;