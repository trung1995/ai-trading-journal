'use client';

import { useState } from 'react';
import { tradeWarnings, type DiaryEntryInput } from '@journal/shared';
import { toForm, fromForm, NUM_FIELDS, type TradeForm } from './TradeForm';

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

function TradeCard({ trade, onAccept, onReject }: { trade: TradeEntry } & Omit<Props, 'entry'>) {
  const [form, setForm] = useState<TradeForm>(() => toForm(trade));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof TradeForm>(k: K, value: TradeForm[K]) {
    setForm((f) => ({ ...f, [k]: value }));
  }

  const current = fromForm(form);
  const warnings = current.success ? tradeWarnings(current.data) : [];

  async function handleAccept() {
    const parsed = fromForm(form);
    if (!parsed.success) return setErrors(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));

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

  return (
    <div style={card}>
      <b>Сделка — проверь цифры</b>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 6, marginTop: 8 }}>
        <span>Инструмент</span>
        <input value={form.instrument} onChange={(e) => setField('instrument', e.target.value)} />

        <span>Направление</span>
        <select
          value={form.direction}
          onChange={(e) => setField('direction', e.target.value === 'short' ? 'short' : 'long')}
        >
          <option value="long">Лонг</option>
          <option value="short">Шорт</option>
        </select>

        {NUM_FIELDS.map(([k, label]) => (
          <label key={k} style={{ display: 'contents' }}>
            <span>{label}</span>
            <input
              inputMode="decimal"
              placeholder="не указано"
              value={form[k]}
              onChange={(e) => setField(k, e.target.value)}
              style={{ fontWeight: 600, background: '#fff8db' }}
            />
          </label>
        ))}

        <span>Эмоция</span>
        <input value={form.emotion} onChange={(e) => setField('emotion', e.target.value)} />

        <span>Причина входа</span>
        <input value={form.reason} placeholder="не указано" onChange={(e) => setField('reason', e.target.value)} />
      </div>

      {warnings.map((w) => <p key={w} style={{ color: '#9a6700' }}>⚠ {w}</p>)}
      {errors.map((m) => <p key={m} style={{ color: 'crimson' }}>{m}</p>)}

      <Buttons saving={saving} onAccept={handleAccept} onReject={onReject} />
    </div>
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
    <div style={card}>
      <b>{entry.type === 'pre_session' ? 'План на сессию' : 'Итог сессии'}</b>
      <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(entry, null, 2)}</pre>
      {failed && <p style={{ color: 'crimson' }}>Не удалось сохранить. Попробуй ещё раз.</p>}
      <Buttons saving={saving} onAccept={handleAccept} onReject={onReject} />
    </div>
  );
}

function Buttons({ saving, onAccept, onReject }: { saving: boolean; onAccept: () => void; onReject: () => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
      <button onClick={onAccept} disabled={saving}>{saving ? 'Сохраняю…' : 'Принять'}</button>
      <button onClick={onReject} disabled={saving}>Отменить</button>
    </div>
  );
}

const card = { border: '1px solid #ddd', borderRadius: 8, padding: 12, margin: '8px 0' };