import type { DiaryEntryInput, ReviewSummary } from '@journal/shared';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { TradeReviewSection } from '@/components/TradeReview';

export type DiaryEntry = DiaryEntryInput & { id: string; occurredAt: string; review?: ReviewSummary | null };
export type TradeEntry = Extract<DiaryEntry, { type: 'trade' }>;

export function DiaryEntryItem({ entry }: { entry: DiaryEntry }) {
  const { t, fmt } = useI18n();
  return (
    <article className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card px-[18px] py-4">
      <span className="text-xs font-medium text-muted-foreground">
        {t.entryTypes[entry.type]} · {fmt.time(entry.occurredAt)}
      </span>
      <EntryBody entry={entry} />
    </article>
  );
}

function EntryBody({ entry }: { entry: DiaryEntry }) {
  const { t } = useI18n();
  switch (entry.type) {
    case 'trade':
      return <TradeBody trade={entry} />;
    case 'pre_session':
      return (
        <>
          {entry.mood && <p className="text-sm leading-relaxed">{t.diary.mood(entry.mood)}</p>}
          {entry.plan && <p className="text-sm leading-relaxed">{entry.plan}</p>}
          {entry.levels.length > 0 && (
            <p className="font-mono text-[13px] text-muted-foreground">{t.diary.levels(entry.levels.join(' · '))}</p>
          )}
        </>
      );
    case 'post_session':
      return (
        <>
          <p className="text-sm leading-relaxed">{entry.summary}</p>
          {entry.violations.length > 0 && (
            <ul aria-label={t.proposal.violations} className="flex flex-wrap gap-1.5">
              {entry.violations.map((v, i) => (
                <li key={i} className="rounded-lg bg-warning px-2 py-0.5 text-xs font-medium text-warning-foreground">
                  {v}
                </li>
              ))}
            </ul>
          )}
        </>
      );
  }
}

function TradeBody({ trade }: { trade: TradeEntry }) {
  const { t, fmt } = useI18n();
  const details: string[] = [`${fmt.number(trade.entry)} → ${t.diary.stopAt(fmt.number(trade.stop))}`];
  if (trade.take !== null) details.push(t.diary.takeAt(fmt.number(trade.take)));
  if (trade.emotion) details.push(t.diary.emotionIs(trade.emotion));

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-base font-semibold">
            {trade.instrument} · {trade.direction === 'long' ? t.trade.longLower : t.trade.shortLower}
          </span>
          <span className="font-mono text-[13px] text-muted-foreground">{details.join(' · ')}</span>
          {trade.reason && <p className="text-sm leading-relaxed text-muted-foreground">{trade.reason}</p>}
        </div>
        {trade.resultPoints !== null && (
          <span className={cn('font-mono text-lg font-medium', trade.resultPoints < 0 ? 'text-loss' : 'text-primary')}>
            {fmt.points(trade.resultPoints)}
          </span>
        )}
      </div>
      <TradeReviewSection entryId={trade.id} summary={trade.review ?? null} />
    </>
  );
}