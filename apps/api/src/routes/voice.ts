import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { storageAs } from '../storage';
import { transcribe } from '../ai/transcribe';
import { AppError, parseInput } from '../errors';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const Body = z.object({
  path: z.string().regex(new RegExp(`^${UUID}/${UUID}\\.(webm|mp4)$`))
});

export const voiceRoutes: FastifyPluginAsync = async (app) => {
  app.post('/api/transcribe', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    const { path } = parseInput(Body, request.body);

    if (!path.startsWith(`${request.userId}/`)) {
      throw new AppError(404, 'not_found', 'Запись не найдена');
    }

    const { data: audio, error } = await storageAs(request.headers.authorization!).download(path);
    if (error || !audio) throw new AppError(404, 'not_found', 'Запись не найдена');

    const started = Date.now();
    try {
      const result = await transcribe(audio, path.split('/')[1]);
      request.log.info(
        {
          userId: request.userId,
          model: result.model,
          bytes: audio.size,
          latencyMs: Date.now() - started,
          usage: result.usage,
          cost: result.cost
        }, 'transcribe finished'
      )
      return { text: result.text };
    } catch (err) {
      request.log.error({ err }, 'transcription failed');
      throw new AppError(502, 'upstream_failed', 'Сервис распознавания недоступен. Попробуйте еще раз.');
    }
  })
}