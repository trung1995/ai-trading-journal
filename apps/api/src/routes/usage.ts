import type { FastifyPluginAsync } from 'fastify';
import type { UsageSummary } from '@journal/shared';
import { spentMicroUsd } from '../db/budgets';

export const usageRoutes: FastifyPluginAsync = async (app) => {
  app.get('/api/usage', async (request): Promise<UsageSummary> => ({
    spentMicroUsd: await spentMicroUsd(request.userId),
    limitMicroUsd: request.limitMicroUsd,
  }));
};