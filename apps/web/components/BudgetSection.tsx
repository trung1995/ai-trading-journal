'use client';

import { useEffect, useState } from 'react';
import { UsageSummary } from '@journal/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function BudgetSection() {
  const { t, fmt } = useI18n();
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<unknown>('/api/usage')
      .then((body) => setUsage(UsageSummary.parse(body)))
      .catch(() => setFailed(true));
  }, []);

  // No limit (null) or a zero limit: nothing to show as a share.
  const percent =
    usage?.limitMicroUsd ? Math.min(100, Math.round((usage.spentMicroUsd / usage.limitMicroUsd) * 100)) : 0;

  return (
    <section
      aria-labelledby="budget-heading"
      className="flex max-w-[760px] flex-col gap-3 rounded-2xl border border-border bg-card p-5"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="budget-heading" className="text-base font-semibold">{t.settings.budget.title}</h2>
        <p className="text-[13px] text-muted-foreground">{t.settings.budget.hint}</p>
      </div>

      {usage === null ? (
        <p className="text-sm text-muted-foreground">{failed ? t.settings.budget.failed : t.common.loading}</p>
      ) : usage.limitMicroUsd === null ? (
        <p className="text-sm">{t.settings.budget.unlimited(fmt.usd(usage.spentMicroUsd))}</p>
      ) : (
        <>
          <p className="text-sm">
            {t.settings.budget.spent(fmt.usd(usage.spentMicroUsd), fmt.usd(usage.limitMicroUsd), percent)}
          </p>
          <div
            role="progressbar"
            aria-label={t.settings.budget.title}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn('h-full rounded-full', percent >= 100 ? 'bg-destructive' : 'bg-primary')}
              style={{ width: `${percent}%` }}
            />
          </div>
        </>
      )}
    </section>
  );
}