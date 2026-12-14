'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isCurrentReview, type TradeReview } from '@journal/shared';
import { api, ApiError } from '@/lib/api';

// `content` stays unknown until isCurrentReview checks it: old reviews have another shape.
type ReviewResponse = { status: 'pending' | 'ready' | 'failed'; content?: unknown; error?: string | null };

export type ReviewState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; review: TradeReview }
  | { kind: 'error'; message: string };

const POLL_MS = 2_000;
const TIMEOUT_MS = 60_000;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function useTradeReview(entryId: string) {
  const [state, setState] = useState<ReviewState>({ kind: 'idle' });
  const active = useRef(true);

  // Stop polling when the card unmounts. Setting `true` on mount matters in React Strict Mode,
  // which mounts, unmounts and mounts again in development.
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    setState({ kind: 'loading' });
    const startedAt = Date.now();
    const path = `/api/diary/${entryId}/review`;

    try {
      let res = await api<ReviewResponse>(path, { 
        method: 'POST', 
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      });
      while (res.status === 'pending') {
        if (Date.now() - startedAt > TIMEOUT_MS) {
          if (active.current) setState({ kind: 'error', message: 'Разбор задерживается. Попробуй ещё раз через минуту.' });
          return;
        }
        await sleep(POLL_MS);
        if (!active.current) return;
        res = await api<ReviewResponse>(path);
      }
      if (!active.current) return;

      if (res.status === 'failed') {
        setState({ kind: 'error', message: 'Не удалось разобрать сделку.' });
      } else if (isCurrentReview(res.content)) {
        setState({ kind: 'ready', review: res.content });
      } else {
        setState({ kind: 'error', message: 'Разбор в старом формате — нажми «Повторить».' });
      }
    } catch (err) {
      if (!active.current) return;
      const tooMany = err instanceof ApiError && err.status === 429;
      setState({
        kind: 'error',
        message: tooMany ? 'Слишком много разборов подряд. Подожди минуту.' : 'Не удалось разобрать сделку.',
      });
    }
  }, [entryId]);

  return { state, run };
}