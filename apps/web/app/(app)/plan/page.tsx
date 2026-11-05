'use client';

import { useEffect, useState } from 'react';
import { SECTION_KEYS, type SectionKey } from '@journal/shared';
import { api } from '../../../lib/api';

const LABELS: Record<SectionKey, string> = {
  market: 'Рынок и инструмент',
  session: 'Сессии / время торговли',
  setups: 'Сетапы',
  risk: 'Риск-менеджмент',
  stop_rules: 'Правила остановки торговли',
  psychology: 'Психология / личные правила',
}

type Section = { key: SectionKey; content: { text: string } | null };

export default function PlanPage() {
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, string>>({});

  useEffect(() => {
    api<{ sections: Section[] }>('/api/plan').then(({ sections }) => {
      const loaded = Object.fromEntries(sections.map((s) => [s.key, s.content?.text ?? '']));
      setTexts(loaded);
      setSaved(loaded);
    });
  }, []);

  async function save(key: SectionKey) {
    const text = texts[key] ?? '';
    await api(`/api/plan/${key}`, { method: 'PUT', body: JSON.stringify({ text }) });
    setSaved((s) => ({ ...s, [key]: text }));
  }

  return (
    <main style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1>Торговый план</h1>
      {SECTION_KEYS.map((key) => {
        const dirty = (texts[key] ?? '') !== (saved[key] ?? '');
        return (
          <section key={key} style={{ marginBottom: 20 }}>
            <h3>{LABELS[key]}</h3>
            <textarea
              rows={3}
              style={{ width: '100%' }}
              value={texts[key] ?? ''}
              onChange={(e) => setTexts((t) => ({ ...t, [key]: e.target.value }))}
            />
            <button onClick={() => save(key)} disabled={!dirty}>{dirty ? 'Сохранить' : 'Сохранено'}</button>
          </section>
        );
      })}
    </main>
  );
}