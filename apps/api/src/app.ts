import Fastify from 'fastify';
import { env } from './env';
import { chatRoutes } from './routes/chat';
import { planRoutes } from './routes/plan';
import { diaryRoutes } from './routes/diary';
import cors from '@fastify/cors';
import { db } from './db/client';
import { sql } from 'drizzle-orm';
import { makeRequireUser, supabaseJwks } from './auth';
import { voiceRoutes } from './routes/voice';
import { AppError, sendError } from './errors';
import type { ErrorCode } from '@journal/shared';
import { randomUUID } from 'node:crypto';
import type { FastifyError } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { JWTVerifyGetKey } from 'jose';
import { transcribe, type TranscribeFn } from './ai/transcribe';
import { deleteAudio, downloadAudio, type DownloadAudio, type DeleteAudio } from './storage';
import { createTradeReviewQueue, TradeReviewQueue } from './queue/tradeReview';
import { createRedis } from './queue/connection';
import { reviewRoutes } from './routes/review';
import { settingsRoutes } from './routes/settings';
import { EvaluatePlanDeps } from './mentor/evaluatePlan';
import { rewriteQueries } from './ai/queryRewrite';
import { embedTexts } from './ai/embeddings';
import { evaluatePlanSections } from './ai/planEvaluation';
import { searchKb } from './db/kb';
import { requireActive } from './activation';
import { usageRoutes } from './routes/usage';

export type AppDeps = {
  jwks?: JWTVerifyGetKey;
  transcribe?: TranscribeFn;
  downloadAudio?: DownloadAudio;
  deleteAudio?: DeleteAudio;
  reviewQueue?: TradeReviewQueue;
  planMentor?: EvaluatePlanDeps;
};

const defaultPlanMentor: EvaluatePlanDeps = {
  rewrite: rewriteQueries,
  embed: embedTexts,
  search: searchKb,
  evaluate: evaluatePlanSections,
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)),
  ]);
}

export function buildApp(deps: AppDeps = {}) {
  const requireUser = makeRequireUser(deps.jwks ?? supabaseJwks);

  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug' },
    genReqId: () => randomUUID(),
    trustProxy: true,
  });

  let reviewQueue = deps.reviewQueue;
  if (!reviewQueue) {
    const redis = createRedis();
    reviewQueue = createTradeReviewQueue(redis);

    const queue = reviewQueue;
    app.addHook('onClose', async () => {
      await queue.close();
      await redis.quit();
    });
  }

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  app.setErrorHandler<FastifyError>((err, request, reply) => {
    if (err instanceof AppError) {
      if (err.status >= 500) request.log.error({ err }, err.message);
      return sendError(request, reply, err.status, err.code, err.message, err.details);
    }

    const status = err.statusCode ?? 500;
    if (status < 500) {
      request.log.info({ err }, 'client error');
      const code: ErrorCode =
        status === 413 ? 'payload_too_large'
          : status === 415 ? 'unsupported_media_type'
            : 'bad_request';
      return sendError(request, reply, status, code, 'Bad request');
    }

    request.log.error({ err }, 'unhandled error');
    return sendError(request, reply, 500, 'internal', 'Something went wrong. Please try again.');
  });

  app.setNotFoundHandler((request, reply) => sendError(request, reply, 404, 'not_found', 'Not found'));

  app.get('/health', async () => ({ ok: true }));
  app.get('/health/db', async () => {
    await db.execute(sql`select 1`)
    return { ok: true };
  })
  app.get('/health/ready', async (request, reply) => {
    try {
      await withTimeout(Promise.all([
        db.execute(sql`select 1`),
        reviewQueue.count(),
      ]), 2000)
      return { ok: true };
    } catch (err) {
      request.log.warn({ err }, 'not ready');
      return reply.code(503).send({ ok: false });
    }
  })

  app.register(cors, {
    origin: [env.WEB_ORIGIN],
    methods: ['GET', 'POST', 'PUT', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    exposedHeaders: ['x-request-id', 'retry-after', 'x-ratelimit-remaining'],
  });

  // Routes that need a user. The hook only applies to routes registered inside this scope.
  app.register(async (scope) => {
    scope.decorateRequest('userId', '');
    scope.decorateRequest('inviteCode', null);
    scope.decorateRequest('limitMicroUsd', null);
    scope.decorateRequest('isAnonymous', false);
    scope.decorateRequest('isDemo', false);

    scope.addHook('onRequest', requireUser);
    scope.addHook('onRequest', requireActive);

    await scope.register(rateLimit, {
      global: false,
      hook: 'preHandler',
      keyGenerator: (request) => request.userId,
      errorResponseBuilder: (_request, context) =>
        new AppError(429, 'rate_limited', `Too many requests. Try again in ${Math.ceil(context.ttl / 1000)} s.`)
    });

    scope.register(chatRoutes);
    scope.register(planRoutes, { mentor: deps.planMentor ?? defaultPlanMentor });
    scope.register(diaryRoutes);
    scope.register(reviewRoutes, { reviewQueue })
    scope.register(settingsRoutes);
    scope.register(usageRoutes);
    scope.register(voiceRoutes, {
      transcribe: deps.transcribe ?? transcribe,
      downloadAudio: deps.downloadAudio ?? downloadAudio,
      deleteAudio: deps.deleteAudio ?? deleteAudio,
    });
  });

  return app;
}