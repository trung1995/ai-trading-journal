'use client';

import { useState } from 'react';
import { tradeWarnings, type DiaryEntryInput } from '@journal/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toForm, fromForm, NUM_FIELDS, type TradeForm } from './TradeForm';
import { EditField, Field, Notice, ProposalActions, ProposalCard } from './ProposalCard';
import { useI18n, type Messages } from '@/lib/i18n';
import type { Formatters } from '@/lib/format';

type TradeEntry = Extract<DiaryEntryInput, { type: 'trade' }>;

type Props = {
  entry: DiaryEntryInput;
  onAccept: (entry: DiaryEntryInput) => Promise<void>;
  onReject: () => void;
};

export function DiaryCard({ entry, onAccept, onReject }: Props) {
  return entry.type === 'trade'
    ? <TradeCard trade={entry} onAccept={onAccept} onReject={onReject} />
    : <SimpleEntryCard entry={entry} onAccept={onAccept} onReject={onReject} />;
}

function riskReward(
  trade: { entry: number; stop: number; take: number | null },
  t: Messages,
  fmt: Formatters,
): string | null {
  if (trade.take === null) return null;
  const risk = Math.abs(trade.entry - trade.stop);
  if (risk === 0) return null;
  const reward = Math.abs(trade.take - trade.entry);
  return t.proposal.riskReward(fmt.number(risk), fmt.number(reward), fmt.number(Math.round((reward / risk) * 10) / 10));
}

const orDash = (v: string): React.ReactNode => v.trim() || <span className="text-muted-foreground">—</span>;

function TradeCard({ trade, onAccept, onReject }: { trade: TradeEntry } & Omit<Props, 'entry'>) {
  const [form, setForm] = useState<TradeForm>(() => toForm(trade));
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { t, fmt } = useI18n();

  function setField<K extends keyof TradeForm>(k: K, value: TradeForm[K]) {
    setForm((f) => ({ ...f, [k]: value }));
  }

  const current = fromForm(form);
  const warnings = current.success ? tradeWarnings(current.data) : [];
  const ratio = current.success && warnings.length === 0 ? riskReward(current.data, t, fmt) : null;

  async function handleAccept() {
    const parsed = fromForm(form);
    if (!parsed.success) {
      setEditing(true);
      setErrors(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
      return;
    }
    setErrors([]);
    setSaving(true);
    try {
      await onAccept({ type: 'trade', ...parsed.data });
    } catch {
      setErrors([t.common.saveFailed]);
    } finally {
      setSaving(false);
    }
  }

  const footer = (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 rounded-xl" onClick={() => setEditing((v) => !v)} disabled={saving}>
          {editing ? t.common.done : t.common.edit}
        </Button>
        <Button className="h-11 rounded-xl" onClick={handleAccept} disabled={saving}>
          {saving ? t.common.saving : t.common.accept}
        </Button>
      </div>
      <Button variant="ghost" size="sm" className="self-center text-muted-foreground" onClick={onReject} disabled={saving}>
        {t.common.discard}
      </Button>
    </div>
  );

  return (
    <ProposalCard
      title={t.entryTypes.trade}
      subtitle={editing ? t.proposal.tradeEditing : t.proposal.tradeSubtitle}
      footer={footer}
    >
      {editing ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <EditField label={t.trade.instrument}>
            <Input value={form.instrument} onChange={(e) => setField('instrument', e.target.value)} />
          </EditField>
          <EditField label={t.trade.direction}>
            <select
              value={form.direction}
              onChange={(e) => setField('direction', e.target.value === 'short' ? 'short' : 'long')}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground"
            >
              <option value="long">{t.trade.long}</option>
              <option value="short">{t.trade.short}</option>
            </select>
          </EditField>
          {NUM_FIELDS.map(([k, label]) => (
            <EditField key={k} label={t.trade[label]}>
              <Input
                inputMode="decimal"
                placeholder={t.common.notSpecified}
                className="font-mono"
                value={form[k]}
                onChange={(e) => setField(k, e.target.value)}
              />
            </EditField>
          ))}
          <EditField label={t.trade.emotion} wide>
            <Input placeholder={t.common.notSpecified} value={form.emotion} onChange={(e) => setField('emotion', e.target.value)} />
          </EditField>
          <EditField label={t.trade.entryReason} wide>
            <Input placeholder={t.common.notSpecified} value={form.reason} onChange={(e) => setField('reason', e.target.value)} />
          </EditField>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <Field label={t.trade.instrument}>{orDash(form.instrument)}</Field>
          <Field label={t.trade.direction}>{form.direction === 'long' ? t.trade.long : t.trade.short}</Field>
          {NUM_FIELDS.map(([k, label]) => (
            <Field key={k} label={t.trade[label]} mono>{orDash(form[k])}</Field>
          ))}
          <Field label={t.trade.emotion} wide>{orDash(form.emotion)}</Field>
          <Field label={t.trade.reason} wide>{orDash(form.reason)}</Field>
        </div>
      )}

      {warnings.map((w) => <Notice key={w} tone="warning">{t.warnings[w]}</Notice>)}
      {ratio && <Notice tone="info">{ratio}</Notice>}
      {errors.length > 0 && (
        <ul role="alert" className="text-sm text-destructive">
          {errors.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
    </ProposalCard>
  );
}

function SimpleEntryCard({ entry, onAccept, onReject }: Props) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { t } = useI18n();

  async function handleAccept() {
    setSaving(true);
    setFailed(false);
    try {
      await onAccept(entry);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProposalCard
      title={t.entryTypes[entry.type]}
      subtitle={t.proposal.entrySubtitle}
      footer={<ProposalActions saving={saving} onAccept={handleAccept} onReject={onReject} />}
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        <EntryFields entry={entry} />
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">{t.common.saveFailed}</p>}
    </ProposalCard>
  );
}

function EntryFields({ entry }: { entry: DiaryEntryInput }) {
  const { t } = useI18n();
  switch (entry.type) {
    case 'pre_session':
      return (
        <>
          <Field label={t.proposal.mood} wide>{orDash(entry.mood)}</Field>
          <Field label={t.proposal.dayPlan} wide>{orDash(entry.plan)}</Field>
          <Field label={t.proposal.levels} wide mono>{orDash(entry.levels.join(' · '))}</Field>
        </>
      );
    case 'post_session':
      return (
        <>
          <Field label={t.proposal.summary} wide>{orDash(entry.summary)}</Field>
          <Field label={t.proposal.violations} wide>{entry.violations.length > 0 ? entry.violations.join('; ') : t.common.none}</Field>
        </>
      );
    case 'trade':
      return null;
  }
}
