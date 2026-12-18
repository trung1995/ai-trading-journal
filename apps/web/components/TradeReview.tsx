'use client';

import { 
  isTradeWarning, 
  type TradeReview, 
  type TradeVerdict,
  type ReviewSummary,
} from '@journal/shared';
import { useTradeReview } from '@/lib/useTradeReview';
import { Citations } from '@/components/Citations';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const VERDICT_STYLE: Record<TradeVerdict, string> = {
  by_plan: 'bg-accent text-accent-foreground',
  violation: 'bg-warning text-warning-foreground',
  unclear: 'bg-muted text-muted-foreground',
};

export function TradeReviewSection({ entryId, summary }: { entryId: string; summary?: ReviewSummary | null }) {
  const { state, run } = useTradeReview(entryId);
  const { t } = useI18n();

  switch (state.kind) {
    case 'idle':
      // A ready review shows its verdict on the card; opening it is free (it is already stored).
      return summary ? (
        <div className="flex flex-wrap items-center gap-3 py-2">
          <span className={cn('rounded-lg px-2 py-0.5 text-xs font-medium', VERDICT_STYLE[summary.verdict])}>
            {t.review.verdicts[summary.verdict]}
          </span>
          <button type="button" onClick={run} className="text-sm font-medium text-primary hover:underline">
            {t.review.open}
          </button>
        </div>
      ) : (
        <button type="button" onClick={run} className="self-start py-2 text-sm font-medium text-primary hover:underline">
          {t.review.run}
        </button>
      );
    case 'loading':
      return (
        <p role="status" className="py-2 text-sm text-muted-foreground">
          {t.review.loading}
        </p>
      );
    case 'error':
      return (
        <div role="alert" className="flex items-center gap-3 py-2 text-sm">
          <span className="text-destructive">{t.review.errors[state.error]}</span>
          <button type="button" onClick={run} className="font-medium text-primary hover:underline">
            {t.common.retry}
          </button>
        </div>
      );
    case 'ready':
      return <TradeReviewCard review={state.review} />;
  }
}

function TradeReviewCard({ review }: { review: TradeReview }) {
  const { t, fmt } = useI18n();
  const { riskReward, stopDistance, warnings } = review.facts;

  return (
    <section aria-label={t.review.label} className="flex flex-col gap-3 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">{t.review.mentor}</span>
        <span className={cn('rounded-lg px-2 py-0.5 text-xs font-medium', VERDICT_STYLE[review.verdict])}>
          {t.review.verdicts[review.verdict]}
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          {t.review.facts(riskReward === null ? '—' : `1:${fmt.number(riskReward)}`, fmt.number(stopDistance))}
        </span>
      </div>

      <p className="text-sm leading-relaxed">{review.summary}</p>

      {warnings.map((w) => (
        <p key={w} className="rounded-xl bg-warning px-3 py-2 text-[13px] text-warning-foreground">
          {/* Reviews stored before warnings became codes keep their original text. */}
          {isTradeWarning(w) ? t.warnings[w] : w}
        </p>
      ))}

      {review.violations.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">{t.review.violations}</h3>
          {review.violations.map((v) => (
            <div key={`${v.sectionKey}/${v.explanation}`} className="flex flex-col gap-1.5 rounded-xl bg-warning/40 px-3 py-2.5">
              <p className="text-sm leading-relaxed">{v.explanation}</p>
              <blockquote className="text-[13px] text-muted-foreground">
                {t.review.yourPlan(t.plan.sections[v.sectionKey])}: {t.common.quote(v.planQuote)}
              </blockquote>
            </div>
          ))}
        </div>
      )}

      {review.advice.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">{t.review.improve}</h3>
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
