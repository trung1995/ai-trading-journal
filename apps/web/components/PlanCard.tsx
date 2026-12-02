'use client';

import { useState } from 'react';
import { SECTION_LABELS, type UpdatePlanInput } from '@journal/shared';
import { ProposalActions, ProposalCard } from './ProposalCard';

type Props = {
  input: UpdatePlanInput;
  currentText: string;
  onAccept: (edited: UpdatePlanInput) => Promise<void>;
  onReject: () => void;
};

export function PlanCard({ input, currentText, onAccept, onReject }: Props) {
  const [text, setText] = useState(input.text);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleAccept() {
    setSaving(true);
    setFailed(false);
    try {
      await onAccept({ sectionKey: input.sectionKey, text });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProposalCard
      title={`План · ${SECTION_LABELS[input.sectionKey]}`}
      subtitle="Проверь изменение перед сохранением"
      footer={<ProposalActions saving={saving} onAccept={handleAccept} onReject={onReject} />}
    >
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Было</span>
        <p className="whitespace-pre-wrap rounded-xl bg-muted px-3 py-2.5 text-sm text-muted-foreground">
          {currentText || 'Не заполнено'}
        </p>
      </div>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Станет
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field-sizing-content min-h-20 resize-none rounded-xl border border-input bg-transparent px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />
      </label>
      {failed && <p role="alert" className="text-sm text-destructive">Не удалось сохранить. Попробуй ещё раз.</p>}
    </ProposalCard>
  );
}
