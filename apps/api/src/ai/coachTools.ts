import { tool } from 'ai'
import { DiaryEntryInput, PostSessionToolInput, PreSessionToolInput, TradeToolInput, UpdatePlanInput } from '@journal/shared'

const confirm = 'The trader will confirm before anything is saved. Only for things that already happened, never for hypothetical questions.';

export const coachTools = {
  add_trade: tool({
    description: `Propose a completed trade for the diary. ${confirm}`,
    inputSchema: TradeToolInput
  }),
  add_pre_session: tool({
    description: `Propose a pre-session entry: mood, plan for the day, key levels. ${confirm}`,
    inputSchema: PreSessionToolInput,
  }),
  add_post_session: tool({
    description: `Propose a session summary: result, rule violations, takeaway. ${confirm}`,
    inputSchema: PostSessionToolInput,
  }),
  update_plan: tool({
    description:
      'Propose a change to one section of the trading plan for the trader to confirm. ' +
      'Only when the trader explicitly changes a rule.',
    inputSchema: UpdatePlanInput
  })
}