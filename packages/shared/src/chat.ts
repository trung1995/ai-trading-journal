import { z } from 'zod';
import { CompletedToolPart } from './coachTools';

const MAX_TEXT = 4000;
const MAX_MESSAGES = 50;

const TextPart = z.object({
  type: z.literal('text'),
  text: z.string().min(1).max(MAX_TEXT),
})

const OtherPart = z
  .object({ type: z.string().refine(t => t !== 'text') })
  .loose();

const ChatMessage = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  parts: z.array(z.union([TextPart, OtherPart])).min(1).max(20),
  metadata: z.object({ source: z.enum(['voice', 'text']).optional() }).optional(),
});

export const SCREENS = ['coach', 'plan', 'diary'] as const;

type ChatMessage = z.infer<typeof ChatMessage>;

// Only client tools wait for the trader; server tools (get_stats) already have results.
const CLIENT_TOOL_PARTS: readonly string[] = CompletedToolPart.shape.type.options;
// A request may end with the user's message, or with an assistant message whose tool calls
// all have results: useChat resubmits that after addToolOutput (sendAutomaticallyWhen) so the
// model can continue. Mirrors lastAssistantMessageIsCompleteWithToolCalls from 'ai'.
function canContinueFrom(last: ChatMessage): boolean {
  if (last.role === 'user') return true;
  const toolParts = last.parts.filter((p) => CLIENT_TOOL_PARTS.includes(p.type));
  return toolParts.length > 0 && toolParts.every((p) => CompletedToolPart.safeParse(p).success);
}

export const ChatRequest = z.object({
  id: z.uuid(),
  messages: z
    .array(ChatMessage)
    .min(1)
    .max(MAX_MESSAGES)
    .refine(
      (m) => canContinueFrom(m[m.length - 1]),
      'Last message must be from user, or an assistant message with all tool calls completed',
    ),
  screen: z.enum(SCREENS).default('coach'),
  timeZone: z.string().max(64).optional(),
});

export type ChatRequest = z.infer<typeof ChatRequest>;