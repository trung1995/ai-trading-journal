import type { PlanSectionEvaluation, PlanVerdict } from '@journal/shared';
import { cn } from '@/lib/utils';

const VERDICTS: Record<Exclude<PlanVerdict, 'empty'>, { label: string; className: string }> = {
  solid: { label: 'Хорошо', className: 'bg-accent text-accent-foreground' },
  needs_work: { label: 'Стоит доработать', className: 'bg-warning text-warning-foreground' },
  no_basis: { label: 'Нет материала в базе', className: 'bg-muted text-muted-foreground' },
};

export function SectionEvaluation({ evaluation }: { evaluation: PlanSectionEvaluation }) {
  if (evaluation.verdict === 'empty') return null;
  const verdict = VERDICTS[evaluation.verdict];

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Ментор</span>
        <span className={cn('rounded-lg px-2 py-0.5 text-xs font-medium', verdict.className)}>{verdict.label}</span>
      </div>
      {evaluation.comment && <p className="text-sm leading-relaxed">{evaluation.comment}</p>}
      {evaluation.citations.map((c) => (
        <details key={`${c.title}/${c.heading}`} className="rounded-xl bg-muted px-3 py-2 text-[13px]">
          <summary className="cursor-pointer font-medium text-muted-foreground">
            Источник: {c.title} › {c.heading}
          </summary>
          <blockquote lang="en" className="mt-2 whitespace-pre-wrap leading-relaxed">
            {c.quote}
          </blockquote>
        </details>
      ))}
    </div>
  );
}