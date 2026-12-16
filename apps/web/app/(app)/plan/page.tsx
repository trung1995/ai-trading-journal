'use client';

import { useState } from 'react';
import { SECTION_KEYS, type SectionKey } from '@journal/shared';
import { usePlan } from '@/lib/plan';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PlanEvaluation, PlanSectionEvaluation } from '@journal/shared';
import { api, apiErrorCode } from '@/lib/api';
import { SectionEvaluation } from '@/components/SectionEvaluation';
import { useI18n } from '@/lib/i18n';

// The evaluation together with the texts it was made for: an edited section must not show stale advice.
type EvaluationSnapshot = { result: PlanEvaluation; texts: Partial<Record<SectionKey, string>> };

export default function PlanPage() {
  const { plan, loaded, savePlan } = usePlan();
  const { t } = useI18n();
  const filled = SECTION_KEYS.filter((k) => (plan[k] ?? '').trim() !== '').length;
  const percent = Math.round((filled / SECTION_KEYS.length) * 100);

  const [evaluation, setEvaluation] = useState<EvaluationSnapshot | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  async function runEvaluation() {
    setEvaluating(true);
    setEvalError(null);
    try {
      // An empty JSON object: Fastify rejects a JSON request with no body.
      const result = await api<PlanEvaluation>('/api/plan/evaluate', { method: 'POST', body: JSON.stringify({}) });
      setEvaluation({ result, texts: { ...plan } });
    } catch (err) {
      setEvalError(apiErrorCode(err) === 'quota_exceeded' ? t.common.quotaExceeded : t.plan.evaluateFailed);
    } finally {
      setEvaluating(false);
    }
  }

  function sectionEvaluation(key: SectionKey): PlanSectionEvaluation | undefined {
    if (!evaluation || evaluation.texts[key] !== plan[key]) return undefined; // the section changed since
    return evaluation.result.sections.find((s) => s.sectionKey === key);
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-[13px] text-muted-foreground">
            {loaded ? t.plan.filled(filled, SECTION_KEYS.length) : t.common.loading}
          </p>
          <h1 className="text-[28px] font-semibold tracking-tight">{t.plan.title}</h1>
        </div>
        <Button
          variant="outline"
          className="h-11 rounded-xl px-[18px]"
          onClick={runEvaluation}
          disabled={evaluating || !loaded || filled === 0}
        >
          {evaluating ? t.plan.evaluating : t.plan.evaluate}
        </Button>
      </header>

      {evalError && <p role="alert" className="text-sm text-destructive">{evalError}</p>}

      <div
        role="progressbar"
        aria-label={t.plan.progress}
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
              evaluation={sectionEvaluation(key)}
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
  evaluation?: PlanSectionEvaluation;
};

function PlanSection({ sectionKey, saved, onSave, evaluation }: PlanSectionProps) {
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { t } = useI18n();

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
          {t.plan.sections[sectionKey]}
        </label>
        {empty && (
          <span className="rounded-lg bg-empty px-2 py-0.5 text-xs font-medium text-empty-foreground">{t.plan.empty}</span>
        )}
      </div>

      <textarea
        id={id}
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={t.plan.placeholder}
        className="field-sizing-content -mx-1 min-h-12 resize-none rounded-md bg-transparent px-1 text-sm leading-relaxed text-muted-foreground outline-none placeholder:text-muted-foreground/60 focus:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
      />

      {(dirty || failed) && (
        <div className="flex items-center justify-end gap-2">
          {failed && <span role="alert" className="mr-auto text-xs text-destructive">{t.plan.notSaved}</span>}
          <Button variant="ghost" size="sm" onClick={() => setDraft(saved)} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? t.common.saving : t.common.save}
          </Button>
        </div>
      )}
      {evaluation && <SectionEvaluation evaluation={evaluation} />}
    </section>
  );
}