'use client';

import { useState } from 'react';
import { SECTION_KEYS, SECTION_LABELS, type SectionKey } from '@journal/shared';
import { usePlan } from '@/lib/plan';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function PlanPage() {
  const { plan, loaded, savePlan } = usePlan();
  const filled = SECTION_KEYS.filter((k) => (plan[k] ?? '').trim() !== '').length;
  const percent = Math.round((filled / SECTION_KEYS.length) * 100);

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-[13px] text-muted-foreground">
          {loaded ? `Заполнено ${filled} из ${SECTION_KEYS.length} секций` : 'Загружаю…'}
        </p>
        <h1 className="text-[28px] font-semibold tracking-tight">Торговый план</h1>
      </header>

      <div
        role="progressbar"
        aria-label="Заполненность плана"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 max-w-[760px] rounded-full bg-border"
      >
        <div className="h-1.5 rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
      </div>

      <div className="grid max-w-[960px] grid-cols-1 gap-3 md:grid-cols-2">
        {SECTION_KEYS.map((key) => {
          const saved = plan[key] ?? '';
          return (
            <PlanSection
              key={`${key}:${saved}`}
              sectionKey={key}
              saved={saved}
              onSave={(text) => savePlan(key, text)}
            />
          );
        })}
      </div>
    </>
  );
}

type PlanSectionProps = {
  sectionKey: SectionKey;
  saved: string;
  onSave: (text: string) => Promise<void>;
};

function PlanSection({ sectionKey, saved, onSave }: PlanSectionProps) {
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const dirty = draft !== saved;
  const empty = saved.trim() === '' && !dirty;
  const id = `plan-${sectionKey}`;

  async function save() {
    setSaving(true);
    setFailed(false);
    try {
      await onSave(draft);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <section
      className={cn(
        'flex flex-col gap-2 rounded-[14px] px-[18px] py-4',
        empty ? 'border border-dashed border-border-strong' : 'border border-border bg-card',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-semibold">
          {SECTION_LABELS[sectionKey]}
        </label>
        {empty && (
          <span className="rounded-lg bg-empty px-2 py-0.5 text-xs font-medium text-empty-foreground">Пусто</span>
        )}
      </div>

      <textarea
        id={id}
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Заполни сам или попроси коуча"
        className="field-sizing-content -mx-1 min-h-12 resize-none rounded-md bg-transparent px-1 text-sm leading-relaxed text-muted-foreground outline-none placeholder:text-muted-foreground/60 focus:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
      />

      {(dirty || failed) && (
        <div className="flex items-center justify-end gap-2">
          {failed && <span role="alert" className="mr-auto text-xs text-destructive">Не сохранилось, попробуй ещё раз</span>}
          <Button variant="ghost" size="sm" onClick={() => setDraft(saved)} disabled={saving}>
            Отменить
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? 'Сохраняю…' : 'Сохранить'}
          </Button>
        </div>
      )}
    </section>
  );
}