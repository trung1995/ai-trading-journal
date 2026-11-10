import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { badRequest } from '../http';
import { storageAs } from '../storage';
import { transcribe } from '../ai/transcribe';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const Body = z.object({
  path: z.string().regex(new RegExp(`^${UUID}/${UUID}\\.(webm|mp4)$`))
});

export const voiceRoutes: FastifyPluginAsync = async (app) => {
  app.post('/api/transcribe', async (request, reply) => {
    const body = Body.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);

    const { path } = body.data;
    if (!path.startsWith(`${request.userId}/`)) {
      return reply.code(404).send({ error: 'not_found' });
    }

    const { data: audio, error } = await storageAs(request.headers.authorization!).download(path);
    if (error || !audio) return reply.code(404).send({ error: 'not_found' });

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
      return reply.code(502).send({ error: 'transcription_failed' });
    }
  })
}