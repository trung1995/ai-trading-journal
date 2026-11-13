import { z } from 'zod';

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

export const ChatRequest = z.object({
  id: z.uuid(),
  messages: z
    .array(ChatMessage)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((m) => m[m.length - 1].role === 'user', 'Last message must be from user'),
  screen: z.enum(SCREENS).default('coach'),
  timeZone: z.string().max(64).optional(),
});

export type ChatRequest = z.infer<typeof ChatRequest>;