import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { AppError, parseInput } from '../errors';
import { findOwnEntry, getReview, markReviewFailed, markReviewPending } from '../db/reviews';
import { enqueueTradeReview, type TradeReviewQueue } from '../queue/tradeReview';
import { isCurrentReview } from '@journal/shared';
import { safeTimeZone } from '../timeZone';

const Params = z.object({ id: z.uuid() });
const ReviewBody = z.object({ timeZone: z.string().max(64).optional() });

export type ReviewDeps = { reviewQueue: TradeReviewQueue };

export const reviewRoutes: FastifyPluginAsync<ReviewDeps> = async (app, { reviewQueue }) => {
  app.post('/api/diary/:id/review', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const { id } = parseInput(Params, request.params);
    const { timeZone } = parseInput(ReviewBody, request.body);

    const entry = await findOwnEntry(request.userId, id);
    if (!entry) throw new AppError(404, 'not_found', 'Запись не найдена');
    if (entry.type !== 'trade') throw new AppError(400, 'bad_request', 'Разбор доступен только для сделок');

    const existing = await getReview(request.userId, id);
    if (existing?.status === 'ready' && isCurrentReview(existing.content)) {
      return { status: 'ready', content: existing.content };
    };

    await markReviewPending(request.userId, id);
    try {
      await enqueueTradeReview(reviewQueue, { 
        entryId: id, 
        userId: request.userId, 
        requestId: request.id,
        timeZone: safeTimeZone(timeZone)
      });
    } catch (err) {
      request.log.error({ err }, 'enqueue failed');
      await markReviewFailed(id, 'Очередь недоступна');
      throw new AppError(503, 'unavailable', 'Сервис временно недоступен. Попробуйте позже.');
    }

    return reply.code(202).send({ status: 'pending' });
  });

  app.get('/api/diary/:id/review', async (request) => {
    const { id } = parseInput(Params, request.params);
    const review = await getReview(request.userId, id);
    if (!review) throw new AppError(404, 'not_found', 'Разбор не найден');
    return { status: review.status, content: review.content, error: review.error };
  });
};