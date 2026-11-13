import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { ChatRequest, CoachMetadata, CompletedToolPart } from '@journal/shared';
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
import { coachTools } from '@journal/shared';
import { logCoachMessages } from '../db/coachMessages';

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

    const started = Date.now();
    const { id: conversationId, messages, screen, timeZone } = parsed.data;
    const last = messages[messages.length - 1];

    const before = last.role === 'user'
      ? [userRow(conversationId, last)]
      : toolRows(conversationId, last);

    await logSafely(request, () => logCoachMessages(request.userId, before));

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
      onFinish: async ({ usage, steps, finalStep, finishReason }) => {
        const usageFromAI = fromAiSDK(usage);
        const cost = calculateCost(finalStep.response.modelId, usageFromAI);

        await logSafely(request, () =>
          logCoachMessages(request.userId, [{
            conversationId,
            role: 'assistant',
            content: steps.map((s) => s.text).join(''),
            data: {
              kind: 'assistant',
              toolCalls: steps.flatMap((s) => s.toolCalls.map((c) => ({ toolCallId: c.toolCallId, toolName: c.toolName }))),
              finishReason,
            },
            model: finalStep.response.modelId,
            usage: usageFromAI,
            costUsd: cost,
            latencyMs: Date.now() - started,
          }])
        );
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

type ChatMessage = ChatRequest['messages'][number];

function textOf(m: ChatMessage): string {
  return m.parts.flatMap((p) => (p.type === 'text' && 'text' in p ? [p.text] : [])).join(' ');
}

function userRow(conversationId: string, m: ChatMessage) {
  const source: CoachMetadata['source'] = m.metadata?.source === 'voice' ? 'voice' : 'text';
  return {
    conversationId,
    role: 'user' as const,
    content: textOf(m),
    data: { kind: 'user' as const, source: source ?? 'text' },
  };
}

function toolRows(conversationId: string, m: ChatMessage) {
  return m.parts.flatMap((p) => {
    const parsed = CompletedToolPart.safeParse(p);
    if (!parsed.success) return [];
    const { toolCallId, type, input, output } = parsed.data;
    return [{
      conversationId,
      role: 'tool' as const,
      content: output.status,
      data: {
        kind: 'tool' as const,
        toolCallId,
        toolName: type.slice('tool-'.length),
        input,
        status: output.status,
        saved: output.status === 'saved' ? output.saved : undefined,
      },
    }];
  });
}

async function logSafely(request: FastifyRequest, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (err) {
    request.log.warn({ err }, 'coach message log failed');
  }
}