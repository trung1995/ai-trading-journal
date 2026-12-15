'use client';

import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { UserSettings, type UserSettingsPatch } from '@journal/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

type SettingsContextValue = {
  settings: UserSettings | null; // null until loaded
  update: (patch: UserSettingsPatch) => Promise<void>;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

// Loads the user's settings after sign-in and applies the saved language.
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { setLocale } = useI18n();
  const [settings, setSettings] = useState<UserSettings | null>(null);

  useEffect(() => {
    api<unknown>('/api/settings')
      .then((body) => {
        const loaded = UserSettings.parse(body);
        setSettings(loaded);
        setLocale(loaded.locale);
      })
      .catch(() => {
        // Keep the cached language; the settings page shows nothing until the next load.
      });
  }, [setLocale]);

  const update = useCallback(
    async (patch: UserSettingsPatch) => {
      const body = await api<unknown>('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) });
      const saved = UserSettings.parse(body);
      setSettings(saved);
      setLocale(saved.locale);
    },
    [setLocale],
  );

  const value = useMemo(() => ({ settings, update }), [settings, update]);
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): SettingsContextValue {
  const ctx = use(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
