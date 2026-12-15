'use client';

import type { PlanSectionEvaluation, PlanVerdict } from '@journal/shared';
import { Citations } from '@/components/Citations';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const VERDICT_STYLE: Record<Exclude<PlanVerdict, 'empty'>, string> = {
  solid: 'bg-accent text-accent-foreground',
  needs_work: 'bg-warning text-warning-foreground',
  no_basis: 'bg-muted text-muted-foreground',
};

export function SectionEvaluation({ evaluation }: { evaluation: PlanSectionEvaluation }) {
  const { t } = useI18n();
  if (evaluation.verdict === 'empty') return null;
  const verdict = evaluation.verdict;

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">{t.review.mentor}</span>
        <span className={cn('rounded-lg px-2 py-0.5 text-xs font-medium', VERDICT_STYLE[verdict])}>{t.plan.verdicts[verdict]}</span>
      </div>
      {evaluation.comment && <p className="text-sm leading-relaxed">{evaluation.comment}</p>}
      <Citations citations={evaluation.citations} />
    </div>
  );
}
