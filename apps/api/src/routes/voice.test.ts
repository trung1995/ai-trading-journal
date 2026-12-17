import { describe, it, expect, afterAll, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildApp, type AppDeps } from '../app';
import { sql } from '../db/client';
import type { TranscribeFn } from '../ai/transcribe';
import type { DownloadAudio, DeleteAudio } from '../storage';
import { testJwks, tokenFor } from '../../test/auth';
import { createUser } from '../../test/db';
import { updateSettings } from '../db/settings';

type TranscribeResult = Awaited<ReturnType<TranscribeFn>>;
const ok: TranscribeResult = { text: 'Зашёл в лонг по DAX от 18450', model: 'gpt-4o-transcribe', usage: undefined, cost: null };

async function setup(overrides: Partial<AppDeps> = {}) {
  const transcribe = vi.fn<TranscribeFn>().mockResolvedValue(ok);
  const downloadAudio = vi.fn<DownloadAudio>().mockResolvedValue(new Blob(['fake audio']));
  const deleteAudio = vi.fn<DeleteAudio>().mockResolvedValue();
  const app = buildApp({ jwks: testJwks, transcribe, downloadAudio, deleteAudio, ...overrides });
  await app.ready();

  const user = await createUser();
  const headers = { authorization: `Bearer ${await tokenFor(user)}` };
  const path = `${user}/${randomUUID()}.webm`;
  const post = (p = path) => app.inject({ method: 'POST', url: '/api/transcribe', headers, payload: { path: p } });

  return { app, user, transcribe, deleteAudio, downloadAudio, post };
}

describe('POST /api/transcribe', () => {
  afterAll(async () => {
    await sql.end();
  });

  it('returns the transcribed text', async () => {
    const { app, transcribe, post } = await setup();

    const res = await post();

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ text: ok.text });
    expect(transcribe).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('detects the spoken language by default and uses the coach language once it is set', async () => {
    const { app, user, transcribe, post } = await setup();

    await post();
    await updateSettings(user, { coachLanguage: 'ru' });
    await post();

    expect(transcribe.mock.calls[0]?.[2]).toEqual({ language: undefined });
    expect(transcribe.mock.calls[1]?.[2]).toEqual({ language: 'ru' });
    await app.close();
  });

  it('returns 404 for another user\'s file and never downloads it', async () => {
    const { app, transcribe, downloadAudio, post } = await setup();

    const res = await post(`${randomUUID()}/${randomUUID()}.webm`);

    expect(res.statusCode).toBe(404);
    expect(downloadAudio).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
    await app.close();
  });

  it('returns 502 upstream_failed when the provider fails', async () => {
    const failing = vi.fn<TranscribeFn>().mockRejectedValue(new Error('provider down'));
    const { app, post } = await setup({ transcribe: failing });

    const res = await post();

    expect(res.statusCode).toBe(502);
    expect(res.json().error.code).toBe('upstream_failed');
    await app.close();
  });

  it('never calls the paid provider beyond the rate limit', async () => {
    const { app, transcribe, post } = await setup();

    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await post()).statusCode);

    expect(statuses).toEqual([...Array(10).fill(200), 429, 429]);
    expect(transcribe).toHaveBeenCalledTimes(10);
    await app.close();
  });

  it('deletes the recording once it is downloaded, even if transcription fails', async () => {
    const { app, deleteAudio, post } = await setup({
      transcribe: vi.fn<TranscribeFn>().mockRejectedValue(new Error('provider down')),
    });

    const res = await post();

    expect(res.statusCode).toBe(502);
    expect(deleteAudio).toHaveBeenCalledTimes(1);
    await app.close();
  });
});
