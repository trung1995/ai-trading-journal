'use client';

import { useState } from 'react';
import { SECTION_LABELS, UpdatePlanInput, type SectionKey } from '@journal/shared';

type Props = {
  input: UpdatePlanInput;
  currentText: string;
  onAccept: (edited: UpdatePlanInput) => Promise<void>;
  onReject: () => void;
}

export function PlanCard({ input, currentText, onAccept, onReject }: Props) {
  const [text, setText] = useState(input.text);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  function handleAccept() {
    setSaving(true);
    setFailed(false);
    try {
      onAccept({ sectionKey: input.sectionKey, text });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, margin: '8px 0' }}>
      <b>Изменить план: {SECTION_LABELS[input.sectionKey]}</b>
      <p style={{ color: '#666', marginBottom: 4 }}>Было:</p>
      <p style={{ whiteSpace: 'pre-wrap', textDecoration: currentText ? 'none' : undefined }}>
        {currentText || '(не заполнено)'}
      </p>
      <p style={{ color: '#666', marginBottom: 4 }}>Станет:</p>
      <textarea rows={4} style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button onClick={handleAccept} disabled={saving}>{saving ? 'Сохраняю…' : 'Принять'}</button>
        <button onClick={onReject}>Отменить</button>
        {failed && <p style={{ color: 'crimson' }}>Не удалось сохранить. Попробуй ещё раз.</p>}
      </div>
    </div>
  );
}