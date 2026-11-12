'use client';

import { useState } from 'react';
import { tradeWarnings } from '@journal/shared';

type Props = {
  input: any,
  onAccept: (edited: any) => void;
  onReject: () => void,
};

const NUM_FIELDS = [
  ['entry', 'Вход'],
  ['stop', 'Стоп'],
  ['take', 'Тейк'],
  ['resultPoints', 'Результат, п.'],
] as const;

export function DiaryCard({ input, onAccept, onReject }: Props) {
  const [v, setV] = useState(input);
  const set = (k: string, val: unknown) => setV((s: any) => ({ ...s, [k]: val }));

  if (v.type !== 'trade') {
    return (
      <div style={card}>
        <b>{v.type === 'pre_session' ? 'План на сессию' : 'Итог сессии'}</b>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(v, null, 2)}</pre>
        <Buttons onAccept={() => onAccept(v)} onReject={onReject} />
      </div>
    );
  }

  const warnings = tradeWarnings(v);

  return (
    <div style={card}>
      <b>Сделка — проверь цифры</b>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 6, marginTop: 8 }}>
        <span>Инструмент</span>
        <input value={v.instrument} onChange={(e) => set('instrument', e.target.value)} />
        <span>Направление</span>
        <select value={v.direction} onChange={(e) => set('direction', e.target.value)}>
          <option value="long">Лонг</option>
          <option value="short">Шорт</option>
        </select>
        {NUM_FIELDS.map(([k, label]) => (
          <label key={k} style={{ display: 'contents' }}>
            <span>{label}</span>
            <input
              inputMode="decimal"
              placeholder="не указано"
              value={v[k] ?? ''}
              onChange={(e) => set(k, e.target.value.trim() === '' ? null : Number(e.target.value))}
              style={{ fontWeight: 600, background: '#fff8db' }}
            />
          </label>
        ))}
        <span>Эмоция</span>
        <input value={v.emotion ?? ''} onChange={(e) => set('emotion', e.target.value || undefined)} />
      </div>
      {warnings.map((w) => <p key={w} style={{ color: '#9a6700' }}>⚠ {w}</p>)}
      <Buttons onAccept={() => onAccept(v)} onReject={onReject} />
    </div>
  )
}

function Buttons({ onAccept, onReject }: { onAccept: () => void; onReject: () => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
      <button onClick={onAccept}>Принять</button>
      <button onClick={onReject}>Отменить</button>
    </div>
  );
}

const card = { border: '1px solid #ddd', borderRadius: 8, padding: 12, margin: '8px 0' };