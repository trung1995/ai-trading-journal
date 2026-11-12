import type { FastifyPluginAsync } from 'fastify';
import { ChatRequest } from '@journal/shared';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  UIMessage,
} from 'ai';
import { MODEL_ID, models } from '../ai/models';
import { coachSystem } from '../ai/prompt';
import { calculateCost, fromAiSDK } from '../cost';
import { getPlan } from '../db/plan';
import { buildCoachSystem } from '../ai/coachPrompt';
import { coachTools } from '../ai/coachTools';

function safeTimeZone(tz: string | undefined): string {
  try {
    if (tz) { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; }
  } catch { }
  return 'Europe/Kyiv';
}

export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.post('/api/chat', { bodyLimit: 256 * 1024 }, async (request, reply) => {
    const parsed = ChatRequest.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: 'invalid_request',
        issues: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
      })
    }

    const abort = new AbortController()
    reply.raw.on('close', () => {
      if (!reply.raw.writableEnded) abort.abort();
    });

    const plan = await getPlan(request.userId)
    const system = buildCoachSystem({
      plan,
      screen: parsed.data.screen,
      timeZone: safeTimeZone(parsed.data.timeZone)
    })

    const result = streamText({
      model: models.coach,
      system: coachSystem,
      instructions: system,
      tools: coachTools,
      stopWhen: stepCountIs(3),
      messages: await convertToModelMessages(parsed.data.messages as UIMessage[]),
      maxOutputTokens: 1024,
      abortSignal: abort.signal,
      onFinish: ({ usage, steps, finalStep }) => {
        const cost = calculateCost(finalStep.response.modelId, fromAiSDK(usage));
        request.log.info({
          userId: request.userId,
          usage: usage, cost,
          toolCalls: steps.flatMap((s) => s.toolCalls.map(c => c.toolName))
        }, 'chat finished');
      },
      onAbort: (event) => {
        const outputEstimate = Math.ceil(streamedChars / 2.8);
        const cost = calculateCost(MODEL_ID, { input: inputTokens, cacheRead: 0, cacheWrite: 0, output: outputEstimate });
        request.log.warn({ inputTokens, outputEstimate, cost, estimated: true }, 'chat aborted');
      },
      onError: ({ error }) => {
        request.log.error({ err: error }, 'chat stream error');
      },
    });

    let inputTokens = 0;
    let streamedChars = 0;

    const uiStream = toUIMessageStream({ stream: result.stream }).pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          if (chunk.type === 'custom') {
            const usage = chunk.providerMetadata?.anthropic?.usage as any;
            if (usage?.input_tokens) inputTokens = usage.input_tokens
            return;
          }
          if (chunk.type === 'text-delta') {
            streamedChars += chunk.delta.length
          }
          controller.enqueue(chunk);
        }
      })
    );

    const response = createUIMessageStreamResponse({
      stream: uiStream,
    });
    reply.status(response.status)
    response.headers.forEach((value, key) => reply.header(key, value));

    return reply.send(response.body);
  });
}