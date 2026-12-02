'use client';

import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import type { SectionKey } from '@journal/shared';
import { api } from '@/lib/api';

type PlanTexts = Partial<Record<SectionKey, string>>;
type Section = { sectionKey: SectionKey; content: { text: string } | null };

type PlanContextValue = {
  plan: PlanTexts;
  loaded: boolean;
  savePlan: (key: SectionKey, text: string) => Promise<void>;
};

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const [plan, setPlan] = useState<PlanTexts>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api<{ sections: Section[] }>('/api/plan').then(({ sections }) => {
      setPlan(Object.fromEntries(sections.map((s) => [s.sectionKey, s.content?.text ?? ''])));
      setLoaded(true);
    });
  }, []);

  const savePlan = useCallback(async (key: SectionKey, text: string) => {
    await api(`/api/plan/${key}`, { method: 'PUT', body: JSON.stringify({ text }) });
    setPlan((p) => ({ ...p, [key]: text }));
  }, []);

  const value = useMemo(() => ({ plan, loaded, savePlan }), [plan, loaded, savePlan]);
  return <PlanContext value={value}>{children}</PlanContext>;
}

export function usePlan(): PlanContextValue {
  const ctx = use(PlanContext);
  if (!ctx) throw new Error('usePlan must be used inside PlanProvider');
  return ctx;
}