'use client';

import { useState } from 'react';
import { SECTION_LABELS, type SectionKey } from '@journal/shared';

type Props = {
  input: { sectionKey: SectionKey; text: string };
  currentText: string;
  onAccept: (edited: { sectionKey: SectionKey; text: string }) => void;
  onReject: () => void;
}

export function PlanCard({ input, currentText, onAccept, onReject }: Props) {
  const [text, setText] = useState(input.text);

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
        <button onClick={() => onAccept({ sectionKey: input.sectionKey, text })}>Принять</button>
        <button onClick={onReject}>Отменить</button>
      </div>
    </div>
  );
}