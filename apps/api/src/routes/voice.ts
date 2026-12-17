import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { TranscribeFn } from '../ai/transcribe';
import type { DeleteAudio, DownloadAudio } from '../storage';
import { AppError, parseInput } from '../errors';
import { getSettings } from '../db/settings';
import { assertWithinBudget, chargeSafely } from '../usage';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const Body = z.object({
  path: z.string().regex(new RegExp(`^${UUID}/${UUID}\\.(webm|mp4)$`))
});

export type VoiceDeps = { transcribe: TranscribeFn; downloadAudio: DownloadAudio; deleteAudio: DeleteAudio };

export const voiceRoutes: FastifyPluginAsync<VoiceDeps> = async (app, { transcribe, downloadAudio, deleteAudio }) => {
  app.post('/api/transcribe', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } }
  }, async (request) => {
    const { path } = parseInput(Body, request.body);

    if (!path.startsWith(`${request.userId}/`)) {
      throw new AppError(404, 'not_found', 'Recording not found');
    }

    const audio = await downloadAudio(request.headers.authorization!, path);
    if (!audio) throw new AppError(404, 'not_found', 'Recording not found')

    // We keep only the text: the recording is deleted as soon as it is in memory.
    await deleteAudio(request.headers.authorization!, path).catch((err) => {
      request.log.warn({ err }, 'recording delete failed');
    });

    // A set coach language is the trader's spoken language; 'auto' lets the model detect it.
    const { coachLanguage } = await getSettings(request.userId);
    const language = coachLanguage === 'auto' ? undefined : coachLanguage;

    await assertWithinBudget(request);
    const started = Date.now();
    try {
      const result = await transcribe(audio, path.split('/')[1], { language });
      await chargeSafely(request.userId, 'voice', result.model, result.cost, request.log);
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
      throw new AppError(502, 'upstream_failed', 'Transcription service unavailable. Please try again.');
    }
  })
}