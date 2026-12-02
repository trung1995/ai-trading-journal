'use client';

import { useState } from 'react';
import { DiaryEntryInput } from '@journal/shared';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const EMPTY = { instrument: 'DAX', direction: 'long', entry: '', stop: '', take: '', resultPoints: '', emotion: '' };
type FormState = typeof EMPTY;

const num = (v: string): number | null => (v.trim() === '' ? null : Number(v));

export function ManualTradeForm({ onSaved }: { onSaved: () => void }) {
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const field = (name: keyof FormState) => ({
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
      emotion: form.emotion.trim() || null,
      reason: null,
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
        body: JSON.stringify(parsed.data),
      });
      setErrors([]);
      setForm(EMPTY);
      setIdempotencyKey(crypto.randomUUID());
      onSaved();
    } catch {
      setErrors(['Не удалось сохранить. Попробуй ещё раз.']);
    } finally {
      setSubmitting(false);
    }
  }

  const labelCls = 'flex flex-col gap-1 text-xs font-medium text-muted-foreground';

  return (
    <form onSubmit={submit} className="grid max-w-[760px] grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-[18px] sm:grid-cols-4">
      <label className={labelCls}>Инструмент<Input {...field('instrument')} /></label>
      <label className={labelCls}>
        Направление
        <select {...field('direction')} className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground">
          <option value="long">Лонг</option>
          <option value="short">Шорт</option>
        </select>
      </label>
      <label className={labelCls}>Вход<Input inputMode="decimal" {...field('entry')} /></label>
      <label className={labelCls}>Стоп<Input inputMode="decimal" {...field('stop')} /></label>
      <label className={labelCls}>Тейк<Input inputMode="decimal" placeholder="необязательно" className="placeholder:text-muted-foreground/60" {...field('take')} /></label>
      <label className={labelCls}>Результат, п.<Input inputMode="decimal" placeholder="необязательно" className="placeholder:text-muted-foreground/60" {...field('resultPoints')} /></label>
      <label className={`${labelCls} col-span-2`}>Эмоция<Input placeholder="одно-два слова" className="placeholder:text-muted-foreground/60" {...field('emotion')} /></label>

      {errors.length > 0 && (
        <ul role="alert" className="col-span-full text-sm text-destructive">
          {errors.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
      <Button type="submit" disabled={submitting} className="col-span-full justify-self-start">
        {submitting ? 'Сохраняю…' : 'Добавить сделку'}
      </Button>
    </form>
  );
}