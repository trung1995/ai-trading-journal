import type { FastifyRequest } from 'fastify';
import { activate, getBudget } from './db/budgets';
import { AppError } from './errors';
import { activateDemo } from './db/demo';

// Runs after requireUser: an account without a budget row may not use the API.
export async function requireActive(request: FastifyRequest) {
  let budget = await getBudget(request.userId);

  if (!budget && request.inviteCode) {
    // Right after sign-up the web app sends several requests at once; they all try to activate.
    // One wins; the others fail (code used up or the budget row already exists) and read the winner's row.
    const activated = await activate(request.userId, request.inviteCode).catch((err) => {
      request.log.warn({ err }, 'activation attempt failed');
      return null;
    });
    budget = activated ?? (await getBudget(request.userId));
  }

  if (!budget && request.isAnonymous) {
    // "Try the demo": an anonymous visitor gets a seeded sandbox instead of an invite.
    // Parallel first requests: one creates it, the others read the winner's row.
    const created = await activateDemo(request.userId).catch((err) => {
      request.log.warn({ err }, 'demo activation failed');
      return null;
    });
    budget = created ?? (await getBudget(request.userId));
  }

  if (!budget) throw new AppError(403, 'not_activated', 'A valid invite code is required');
  request.limitMicroUsd = budget.limitMicroUsd;
  request.isDemo = budget.demo;
}