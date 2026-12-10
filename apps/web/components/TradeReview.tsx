'use client';

import { SECTION_LABELS, type TradeReview, type TradeVerdict } from '@journal/shared';
import { useTradeReview } from '@/lib/useTradeReview';
import { Citations } from '@/components/Citations';
import { cn } from '@/lib/utils';

const VERDICTS: Record<TradeVerdict, { label: string; className: string }> = {
  by_plan: { label: 'По плану', className: 'bg-accent text-accent-foreground' },
  violation: { label: 'Нарушение плана', className: 'bg-warning text-warning-foreground' },
  unclear: { label: 'В плане нет правил для оценки', className: 'bg-muted text-muted-foreground' },
};

export function TradeReviewSection({ entryId }: { entryId: string }) {
  const { state, run } = useTradeReview(entryId);

  switch (state.kind) {
    case 'idle':
      return (
        <button type="button" onClick={run} className="self-start py-2 text-sm font-medium text-primary hover:underline">
          Разобрать сделку →
        </button>
      );
    case 'loading':
      return (
        <p role="status" className="py-2 text-sm text-muted-foreground">
          Ментор разбирает сделку…
        </p>
      );
    case 'error':
      return (
        <div role="alert" className="flex items-center gap-3 py-2 text-sm">
          <span className="text-destructive">{state.message}</span>
          <button type="button" onClick={run} className="font-medium text-primary hover:underline">
            Повторить
          </button>
        </div>
      );
    case 'ready':
      return <TradeReviewCard review={state.review} />;
  }
}

function TradeReviewCard({ review }: { review: TradeReview }) {
  const verdict = VERDICTS[review.verdict];
  const { riskReward, stopDistance, warnings } = review.facts;

  return (
    <section aria-label="Разбор сделки" className="flex flex-col gap-3 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Ментор</span>
        <span className={cn('rounded-lg px-2 py-0.5 text-xs font-medium', verdict.className)}>{verdict.label}</span>
        <span className="font-mono text-xs text-muted-foreground">
          R:R {riskReward === null ? '—' : `1:${riskReward}`} · стоп {stopDistance}
        </span>
      </div>

      <p className="text-sm leading-relaxed">{review.summary}</p>

      {warnings.map((w) => (
        <p key={w} className="rounded-xl bg-warning px-3 py-2 text-[13px] text-warning-foreground">
          {w}
        </p>
      ))}

      {review.violations.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">Нарушения</h3>
          {review.violations.map((v) => (
            <div key={`${v.sectionKey}/${v.explanation}`} className="flex flex-col gap-1.5 rounded-xl bg-warning/40 px-3 py-2.5">
              <p className="text-sm leading-relaxed">{v.explanation}</p>
              <blockquote className="text-[13px] text-muted-foreground">
                Твой план · {SECTION_LABELS[v.sectionKey]}: «{v.planQuote}»
              </blockquote>
            </div>
          ))}
        </div>
      )}

      {review.advice.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">Что улучшить</h3>
          {review.advice.map((a) => (
            <div key={a.text} className="flex flex-col gap-1.5">
              <p className="text-sm leading-relaxed">{a.text}</p>
              <Citations citations={a.citations} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}