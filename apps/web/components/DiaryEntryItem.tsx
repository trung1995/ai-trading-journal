import type { DiaryEntryInput } from '@journal/shared';
import { formatPoints, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { TradeReviewSection } from '@/components/TradeReview';

export type DiaryEntry = DiaryEntryInput & { id: string; occurredAt: string };
export type TradeEntry = Extract<DiaryEntry, { type: 'trade' }>;

const TYPE_LABEL: Record<DiaryEntry['type'], string> = {
  pre_session: 'До сессии',
  trade: 'Сделка',
  post_session: 'После сессии',
};

export function DiaryEntryItem({ entry }: { entry: DiaryEntry }) {
  return (
    <article className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card px-[18px] py-4">
      <span className="text-xs font-medium text-muted-foreground">
        {TYPE_LABEL[entry.type]} · {formatTime(entry.occurredAt)}
      </span>
      <EntryBody entry={entry} />
    </article>
  );
}

function EntryBody({ entry }: { entry: DiaryEntry }) {
  switch (entry.type) {
    case 'trade':
      return <TradeBody trade={entry} />;
    case 'pre_session':
      return (
        <>
          {entry.mood && <p className="text-sm leading-relaxed">Настрой: {entry.mood}</p>}
          {entry.plan && <p className="text-sm leading-relaxed">{entry.plan}</p>}
          {entry.levels.length > 0 && (
            <p className="font-mono text-[13px] text-muted-foreground">Уровни: {entry.levels.join(' · ')}</p>
          )}
        </>
      );
    case 'post_session':
      return (
        <>
          <p className="text-sm leading-relaxed">{entry.summary}</p>
          {entry.violations.length > 0 && (
            <ul aria-label="Нарушения плана" className="flex flex-wrap gap-1.5">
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
  const details: string[] = [`${trade.entry} → стоп ${trade.stop}`];
  if (trade.take !== null) details.push(`тейк ${trade.take}`);
  if (trade.emotion) details.push(`эмоция: ${trade.emotion}`);

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-base font-semibold">
            {trade.instrument} · {trade.direction === 'long' ? 'лонг' : 'шорт'}
          </span>
          <span className="font-mono text-[13px] text-muted-foreground">{details.join(' · ')}</span>
          {trade.reason && <p className="text-sm leading-relaxed text-muted-foreground">{trade.reason}</p>}
        </div>
        {trade.resultPoints !== null && (
          <span className={cn('font-mono text-lg font-medium', trade.resultPoints < 0 ? 'text-loss' : 'text-primary')}>
            {formatPoints(trade.resultPoints)}
          </span>
        )}
      </div>
      <TradeReviewSection entryId={trade.id} />
    </>
  );
}