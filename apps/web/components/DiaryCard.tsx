'use client';

import { useState } from 'react';
import { tradeWarnings, type DiaryEntryInput } from '@journal/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toForm, fromForm, NUM_FIELDS, type TradeForm } from './TradeForm';
import { EditField, Field, Notice, ProposalActions, ProposalCard } from './ProposalCard';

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

const numFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 6, useGrouping: false });

function riskReward(t: { entry: number; stop: number; take: number | null }): string | null {
  if (t.take === null) return null;
  const risk = Math.abs(t.entry - t.stop);
  if (risk === 0) return null;
  const reward = Math.abs(t.take - t.entry);
  return `Риск ${numFmt.format(risk)}, потенциал ${numFmt.format(reward)} — соотношение 1 к ${(reward / risk).toFixed(1)}.`;
}

const orDash = (v: string): React.ReactNode => v.trim() || <span className="text-muted-foreground">—</span>;

function TradeCard({ trade, onAccept, onReject }: { trade: TradeEntry } & Omit<Props, 'entry'>) {
  const [form, setForm] = useState<TradeForm>(() => toForm(trade));
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof TradeForm>(k: K, value: TradeForm[K]) {
    setForm((f) => ({ ...f, [k]: value }));
  }

  const current = fromForm(form);
  const warnings = current.success ? tradeWarnings(current.data) : [];
  const ratio = current.success && warnings.length === 0 ? riskReward(current.data) : null;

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
      setErrors(['Не удалось сохранить. Попробуй ещё раз.']);
    } finally {
      setSaving(false);
    }
  }

  const footer = (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 rounded-xl" onClick={() => setEditing((v) => !v)} disabled={saving}>
          {editing ? 'Готово' : 'Изменить'}
        </Button>
        <Button className="h-11 rounded-xl" onClick={handleAccept} disabled={saving}>
          {saving ? 'Сохраняю…' : 'Принять'}
        </Button>
      </div>
      <Button variant="ghost" size="sm" className="self-center text-muted-foreground" onClick={onReject} disabled={saving}>
        Не сохранять
      </Button>
    </div>
  );

  return (
    <ProposalCard
      title="Сделка"
      subtitle={editing ? 'Исправь поля и нажми «Принять»' : 'Проверь цифры перед сохранением'}
      footer={footer}
    >
      {editing ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <EditField label="Инструмент">
            <Input value={form.instrument} onChange={(e) => setField('instrument', e.target.value)} />
          </EditField>
          <EditField label="Направление">
            <select
              value={form.direction}
              onChange={(e) => setField('direction', e.target.value === 'short' ? 'short' : 'long')}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground"
            >
              <option value="long">Лонг</option>
              <option value="short">Шорт</option>
            </select>
          </EditField>
          {NUM_FIELDS.map(([k, label]) => (
            <EditField key={k} label={label}>
              <Input
                inputMode="decimal"
                placeholder="не указано"
                className="font-mono"
                value={form[k]}
                onChange={(e) => setField(k, e.target.value)}
              />
            </EditField>
          ))}
          <EditField label="Эмоция" wide>
            <Input placeholder="не указано" value={form.emotion} onChange={(e) => setField('emotion', e.target.value)} />
          </EditField>
          <EditField label="Причина входа" wide>
            <Input placeholder="не указано" value={form.reason} onChange={(e) => setField('reason', e.target.value)} />
          </EditField>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <Field label="Инструмент">{orDash(form.instrument)}</Field>
          <Field label="Направление">{form.direction === 'long' ? 'Лонг' : 'Шорт'}</Field>
          {NUM_FIELDS.map(([k, label]) => (
            <Field key={k} label={label} mono>{orDash(form[k])}</Field>
          ))}
          <Field label="Эмоция" wide>{orDash(form.emotion)}</Field>
          <Field label="Причина" wide>{orDash(form.reason)}</Field>
        </div>
      )}

      {warnings.map((w) => <Notice key={w} tone="warning">{w}</Notice>)}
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
      title={entry.type === 'pre_session' ? 'До сессии' : 'После сессии'}
      subtitle="Проверь запись перед сохранением"
      footer={<ProposalActions saving={saving} onAccept={handleAccept} onReject={onReject} />}
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        <EntryFields entry={entry} />
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">Не удалось сохранить. Попробуй ещё раз.</p>}
    </ProposalCard>
  );
}

function EntryFields({ entry }: { entry: DiaryEntryInput }) {
  switch (entry.type) {
    case 'pre_session':
      return (
        <>
          <Field label="Настрой" wide>{orDash(entry.mood)}</Field>
          <Field label="План на день" wide>{orDash(entry.plan)}</Field>
          <Field label="Уровни" wide mono>{orDash(entry.levels.join(' · '))}</Field>
        </>
      );
    case 'post_session':
      return (
        <>
          <Field label="Итог" wide>{orDash(entry.summary)}</Field>
          <Field label="Нарушения плана" wide>{entry.violations.length > 0 ? entry.violations.join('; ') : 'нет'}</Field>
        </>
      );
    case 'trade':
      return null;
  }
}
