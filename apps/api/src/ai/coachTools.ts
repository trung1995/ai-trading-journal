import { tool } from 'ai'
import { DiaryEntryInput, UpdatePlanInput } from '@journal/shared'

export const coachTools = {
  add_diary_entry: tool({
    description:
      'Propose a diary entry for the trader to confirm: a completed trade, a pre-session plan, or a session summary. ' +
      'Only for things that already happened. Never for hypothetical questions.',
    inputSchema: DiaryEntryInput,
  }),
  update_plan: tool({
    description:
      'Propose a change to one section of the trading plan for the trader to confirm. ' +
      'Only when the trader explicitly changes a rule.',
    inputSchema: UpdatePlanInput
  })
}