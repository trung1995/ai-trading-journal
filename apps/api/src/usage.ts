import type { FastifyRequest } from 'fastify';
import { recordUsage, spentMicroUsd, type UsageFeature } from './db/budgets';
import { toMicroUsd } from './cost';
import { AppError } from './errors';

type WarnLogger = { warn(obj: object, msg: string): void };

// Pre-check before a paid call. It may overshoot by about one call (or a few parallel ones):
// the price is known only after the call. Accepted for a $0.50 test budget.
export async function assertWithinBudget(request: FastifyRequest): Promise<void> {
  const limit = request.limitMicroUsd;
  if (limit === null) return;
  if ((await spentMicroUsd(request.userId)) >= limit) {
    throw new AppError(429, 'quota_exceeded', 'The AI budget for this account is used up');
  }
}

// The money is already spent here, so a failed write must not break the user's response.
export async function chargeSafely(
  userId: string, feature: UsageFeature, model: string, costUsd: number | null, log: WarnLogger,
): Promise<void> {
  if (costUsd === null) {
    log.warn({ feature, model }, 'usage not recorded: unknown price');
    return;
  }
  if (costUsd <= 0) return;
  try {
    await recordUsage({ userId, feature, model, costMicroUsd: toMicroUsd(costUsd) });
  } catch (err) {
    log.warn({ err, feature }, 'usage record failed');
  }
}