import { createAnthropic } from "@ai-sdk/anthropic";
import { env } from '../env';

const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
export const MODEL_ID = 'claude-haiku-5-5'

export const models = {
  coach: anthropic('claude-haiku-5-5'),
}