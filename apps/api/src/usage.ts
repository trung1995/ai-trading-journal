import type { FastifyRequest } from 'fastify';
import { demoSpentMicroUsd, recordUsage, spentMicroUsd, type UsageFeature } from './db/budgets';
import { toMicroUsd } from './cost';
import { AppError } from './errors';
import { DEMO_DAILY_CAP_MICRO_USD } from './demo/limits';

type WarnLogger = { warn(obj: object, msg: string): void };

// Pre-check before a paid call. It may overshoot by about one call (or a few parallel ones):
// the price is known only after the call. Accepted for a $0.50 test budget.
export async function assertWithinBudget(request: FastifyRequest): Promise<void> {
  const limit = request.limitMicroUsd;
  if (limit === null) return;
  if ((await spentMicroUsd(request.userId)) >= limit) {
    throw new AppError(429, 'quota_exceeded', 'The AI budget for this account is used up');
  }
  // Each sandbox is small, but anyone can open one: all demo sandboxes share a daily cap.
  if (request.isDemo) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if ((await demoSpentMicroUsd(since)) >= DEMO_DAILY_CAP_MICRO_USD) {
      throw new AppError(429, 'quota_exceeded', 'The demo budget for today is used up');
    }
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