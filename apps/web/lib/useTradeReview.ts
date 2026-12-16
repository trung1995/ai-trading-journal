'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isCurrentReview, type TradeReview } from '@journal/shared';
import { api, apiErrorCode } from '@/lib/api';

// `content` stays unknown until isCurrentReview checks it: old reviews have another shape.
type ReviewResponse = { status: 'pending' | 'ready' | 'failed'; content?: unknown; error?: string | null };

// Codes, not text: the card shows them in the user's language.
export type ReviewError = 'timeout' | 'failed' | 'legacy' | 'rate_limited' | 'quota_exceeded';

export type ReviewState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; review: TradeReview }
  | { kind: 'error'; error: ReviewError };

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
          if (active.current) setState({ kind: 'error', error: 'timeout' });
          return;
        }
        await sleep(POLL_MS);
        if (!active.current) return;
        res = await api<ReviewResponse>(path);
      }
      if (!active.current) return;

      if (res.status === 'failed') {
        setState({ kind: 'error', error: 'failed' });
      } else if (isCurrentReview(res.content)) {
        setState({ kind: 'ready', review: res.content });
      } else {
        setState({ kind: 'error', error: 'legacy' });
      }
    } catch (err) {
      if (!active.current) return;
      const code = apiErrorCode(err);
      setState({
        kind: 'error',
        error: code === 'quota_exceeded' ? 'quota_exceeded' : code === 'rate_limited' ? 'rate_limited' : 'failed',
      });
    }
  }, [entryId]);

  return { state, run };
}