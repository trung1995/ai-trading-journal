'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { onDiaryChanged } from '@/lib/diaryEvents';
import { dayKey } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { DiaryEntryItem, type DiaryEntry, type TradeEntry } from '@/components/DiaryEntryItem';
import { ManualTradeForm } from '@/components/ManualTradeForm';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type DiaryPage = { entries: DiaryEntry[]; nextCursor: string | null };
type DayGroup = { key: string; label: string; items: DiaryEntry[] };

export default function DiaryPage() {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const { t, fmt } = useI18n();

  const load = useCallback(() => {
    api<DiaryPage>('/api/diary').then((r) => {
      setEntries(r.entries);
      setNextCursor(r.nextCursor);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    load();
    return onDiaryChanged(load);
  }, [load]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const r = await api<DiaryPage>(`/api/diary?cursor=${encodeURIComponent(nextCursor)}`);
      setEntries((prev) => [...prev, ...r.entries]);
      setNextCursor(r.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  const stats = todayStats(entries);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-[13px] text-muted-foreground">{fmt.day(new Date())}</p>
          <h1 className="text-[28px] font-semibold tracking-tight">{t.diary.title}</h1>
        </div>
        <Button variant="outline" className="h-11 rounded-xl px-[18px]" aria-expanded={showForm} onClick={() => setShowForm((v) => !v)}>
          {showForm ? t.diary.hideForm : t.diary.addManually}
        </Button>
      </header>

      {showForm && <ManualTradeForm onSaved={() => { setShowForm(false); load(); }} />}

      <div className="grid max-w-[760px] grid-cols-3 gap-2 sm:gap-3">
        {/* Until the diary loads there is nothing to count: a dash, not a misleading zero. */}
        <Stat label={t.diary.tradesToday} value={loaded ? String(stats.trades) : '—'} />
        <Stat
          label={t.diary.dayResult}
          value={loaded ? fmt.points(stats.points) : '—'}
          tone={loaded && stats.points < 0 ? 'loss' : loaded && stats.points > 0 ? 'profit' : undefined}
        />
        <Stat label={t.diary.violations} value={loaded ? String(stats.violations) : '—'} />
      </div>

      {loaded && entries.length === 0 && (
        <p className="max-w-[760px] rounded-2xl border border-dashed border-border-strong px-[18px] py-4 text-sm text-muted-foreground">
          {t.diary.empty}
        </p>
      )}

      {groupByDay(entries, t.diary.today, fmt.day).map((g) => (
        <section key={g.key} aria-label={g.label} className="flex max-w-[760px] flex-col gap-2.5">
          <h2 className="text-[13px] font-medium text-muted-foreground">{g.label}</h2>
          {g.items.map((e) => <DiaryEntryItem key={e.id} entry={e} />)}
        </section>
      ))}

      {nextCursor && (
        <Button variant="ghost" className="self-start" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? t.common.loading : t.diary.showMore}
        </Button>
      )}
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'profit' | 'loss' }) {
  return (
    <div className="flex flex-col rounded-[14px] border border-border bg-card px-3 py-3 sm:px-4 sm:py-3.5">
      <p className="text-xs leading-tight text-muted-foreground">{label}</p>
      {/* Pushed to the bottom: values line up even when one label wraps and another doesn't. */}
      <p className={cn('mt-auto pt-1 font-mono text-lg font-medium sm:text-[22px]', tone === 'loss' && 'text-loss', tone === 'profit' && 'text-primary')}>
        {value}
      </p>
    </div>
  );
}

function todayStats(entries: DiaryEntry[]) {
  const today = dayKey(new Date());
  const todays = entries.filter((e) => dayKey(new Date(e.occurredAt)) === today);
  const trades = todays.filter((e): e is TradeEntry => e.type === 'trade');
  return {
    trades: trades.length,
    points: trades.reduce((sum, t) => sum + (t.resultPoints ?? 0), 0),
    // Rules broken today: from post-session notes and from the reviews of today's trades.
    violations: todays.reduce(
      (n, e) => n + (e.type === 'post_session' ? e.violations.length : e.type === 'trade' ? (e.review?.violations ?? 0) : 0),
      0,
    ),
  };
}

function groupByDay(entries: DiaryEntry[], todayLabel: string, formatDay: (d: Date) => string): DayGroup[] {
  const today = dayKey(new Date());
  const groups: DayGroup[] = [];
  for (const e of entries) {
    const d = new Date(e.occurredAt);
    const key = dayKey(d);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(e);
    else groups.push({ key, label: key === today ? todayLabel : formatDay(d), items: [e] });
  }
  return groups;
}