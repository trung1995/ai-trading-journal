'use client';

import { createContext, use, useEffect, useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@journal/shared';
import { makeFormatters, type Formatters } from '@/lib/format';
import { en, type Messages } from './en';
import { uk } from './uk';
import { ru } from './ru';

export type { Messages };

const MESSAGES: Record<Locale, Messages> = { en, uk, ru };

// Each language in its own name, so a user can find theirs whatever the current language is.
export const LANGUAGE_SELF_NAMES: Record<Locale, string> = { en: 'English', uk: 'Українська', ru: 'Русский' };

// The chosen language lives in localStorage, so the login page and the first render after
// a reload use it before the settings arrive from the API. React reads it as an external store.
const STORAGE_KEY = 'locale';
const listeners = new Set<() => void>();
let memoryLocale: Locale | null = null; // used when storage is blocked, e.g. in some private modes

const isLocale = (value: string | null): value is Locale => LOCALES.some((l) => l === value);

function readStoredLocale(): Locale | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener('storage', onChange); // another tab changed the language
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

const getSnapshot = (): Locale => readStoredLocale() ?? memoryLocale ?? DEFAULT_LOCALE;
const getServerSnapshot = (): Locale => DEFAULT_LOCALE;

function setLocale(next: Locale): void {
  memoryLocale = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // not critical: the API still keeps the setting
  }
  listeners.forEach((notify) => notify());
}

type I18n = { locale: Locale; t: Messages; fmt: Formatters; setLocale: (locale: Locale) => void };

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // The server renders the default language; the stored one is applied after hydration.
  const locale = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(() => {
    const t = MESSAGES[locale];
    return { locale, t, fmt: makeFormatters(locale, t), setLocale };
  }, [locale]);

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  const ctx = use(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
