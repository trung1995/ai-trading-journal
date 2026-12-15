import type { FastifyPluginAsync } from 'fastify';
import { UserSettingsPatch } from '@journal/shared';
import { getSettings, updateSettings } from '../db/settings';
import { parseInput } from '../errors';

export const settingsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/settings', async (request) => getSettings(request.userId));

  // PATCH: the client sends only what changed, e.g. { "locale": "uk" }.
  app.patch('/api/settings', async (request) => {
    const patch = parseInput(UserSettingsPatch, request.body);
    return updateSettings(request.userId, patch);
  });
};
