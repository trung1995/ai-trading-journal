'use client';

import { useEffect, useState } from 'react';
import { DiaryEntryInput } from '@journal/shared';
import { api } from '../../../lib/api';

// What GET /api/diary returns per entry (see fromRow in apps/api/src/db/diary.ts):
// the input fields plus id, with occurredAt always set (Date serialized to an ISO string).
type DiaryEntry = DiaryEntryInput & { id: string; occurredAt: string };
type DiaryPage = { entries: DiaryEntry[]; nextCursor: string | null };

const EMPTY = { instrument: 'DAX', direction: 'long', entry: '', stop: '', take: '', resultPoints: '', emotion: '' };
const num = (v: string) => (v.trim() === '' ? null : Number(v));

export default function DiaryPage() {
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);

  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<string[]>([]);

  const load = () => {
    api<DiaryPage>('/api/diary')
      .then((r) => {
        setEntries(r.entries);
        setNextCursor(r.nextCursor)
      });
  };

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const r = await api<DiaryPage>(`/api/diary?cursor=${encodeURIComponent(nextCursor)}`);
      setEntries((prev) => [...prev, ...r.entries])
      setNextCursor(r.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => { load(); }, []);

  const field = (name: keyof typeof EMPTY) => ({
    value: form[name],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const parsed = DiaryEntryInput.safeParse({
      type: 'trade',
      instrument: form.instrument,
      direction: form.direction,
      entry: num(form.entry),
      stop: num(form.stop),
      take: num(form.take),
      resultPoints: num(form.resultPoints),
      emotion: form.emotion || undefined,
    });
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
      return;
    }

    setSubmitting(true);
    try {
      await api('/api/diary', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(parsed.data)
      });
      setErrors([]);
      setForm(EMPTY);
      setIdempotencyKey(crypto.randomUUID())
      load();
    } catch {
      setErrors(['Не удалось сохранить. Попробуйте еще раз.'])
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1>Дневник</h1>

      <form onSubmit={submit} style={{ display: 'grid', gap: 8, marginBottom: 24 }}>
        <input placeholder="Инструмент" {...field('instrument')} />
        <select {...field('direction')}>
          <option value="long">Лонг</option>
          <option value="short">Шорт</option>
        </select>
        <input placeholder="Вход" inputMode="decimal" {...field('entry')} />
        <input placeholder="Стоп" inputMode="decimal" {...field('stop')} />
        <input placeholder="Тейк (необязательно)" inputMode="decimal" {...field('take')} />
        <input placeholder="Результат, пункты (необязательно)" inputMode="decimal" {...field('resultPoints')} />
        <input placeholder="Эмоция" {...field('emotion')} />
        {errors.length > 0 && <ul style={{ color: 'crimson' }}>{errors.map((m) => <li key={m}>{m}</li>)}</ul>}
        <button type="submit" disabled={submitting}>Добавить сделку</button>
      </form>

      <ul>
        {entries.map((e) => (
          <li key={e.id}>
            {new Date(e.occurredAt).toLocaleString('ru-RU')} · {e.type === 'trade'
              ? `${e.instrument} ${e.direction} ${e.entry} → стоп ${e.stop} · ${e.resultPoints ?? '—'} п.`
              : e.type}
          </li>
        ))}
      </ul>
      {nextCursor && (
        <button type="button" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Загружаю…' : 'Показать ещё'}
        </button>
      )}
    </main>
  );
}