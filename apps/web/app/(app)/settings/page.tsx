'use client';

import { useState } from 'react';
import { COACH_LANGUAGES, DEFAULT_LOCALE, LOCALES, type CoachLanguage, type UserSettingsPatch } from '@journal/shared';
import { useSettings } from '@/lib/settings';
import { useSession } from '@/lib/useSession';
import { supabase } from '@/lib/supabase';
import { LANGUAGE_SELF_NAMES, useI18n } from '@/lib/i18n';
import { formatSample } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { BudgetSection } from '@/components/BudgetSection';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

const isCoachLanguage = (value: string): value is CoachLanguage => COACH_LANGUAGES.some((l) => l === value);

export default function SettingsPage() {
  const { settings, update } = useSettings();
  const session = useSession();
  const { t } = useI18n();
  const [status, setStatus] = useState<SaveStatus>('idle');

  async function save(patch: UserSettingsPatch) {
    setStatus('saving');
    try {
      await update(patch);
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }

  const statusText =
    status === 'saving' ? t.settings.saving
      : status === 'saved' ? t.settings.saved
        : status === 'failed' ? t.settings.failed
          : t.settings.savedNote;

  return (
    <>
      <header className="flex flex-col gap-1">
        <p role="status" className={cn('text-[13px]', status === 'failed' ? 'text-destructive' : 'text-muted-foreground')}>
          {statusText}
        </p>
        <h1 className="text-[28px] font-semibold tracking-tight">{t.settings.title}</h1>
      </header>

      <section
        aria-labelledby="language-heading"
        className="flex max-w-[760px] flex-col gap-4 rounded-2xl border border-border bg-card p-5"
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="language-heading" className="text-base font-semibold">{t.settings.language}</h2>
          <p className="text-[13px] text-muted-foreground">{t.settings.languageHint}</p>
        </div>

        {settings === null ? (
          <p className="text-sm text-muted-foreground">{t.common.loading}</p>
        ) : (
          <>
            <fieldset className="flex flex-col gap-2" disabled={status === 'saving'}>
              <legend className="mb-2 text-[13px] font-medium">{t.settings.interfaceLanguage}</legend>
              {LOCALES.map((locale) => (
                <label
                  key={locale}
                  className={cn(
                    'flex h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-sm transition-colors',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/40',
                    settings.locale === locale ? 'border-primary bg-accent/50' : 'border-border hover:bg-muted',
                  )}
                >
                  <input
                    type="radio"
                    name="locale"
                    value={locale}
                    checked={settings.locale === locale}
                    onChange={() => save({ locale })}
                    className="accent-primary"
                  />
                  <span lang={locale} className="flex flex-1 items-center gap-2 font-medium">
                    {LANGUAGE_SELF_NAMES[locale]}
                    {locale === DEFAULT_LOCALE && (
                      <span lang={settings.locale} className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                        {t.settings.default}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[13px] text-muted-foreground">{formatSample(locale)}</span>
                </label>
              ))}
            </fieldset>

            <div className="h-px bg-border" />

            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_260px] sm:gap-4">
              <div className="flex flex-col gap-0.5">
                <label htmlFor="coach-language" className="text-[13px] font-medium">{t.settings.coachLanguage}</label>
                <span className="text-[13px] text-muted-foreground">{t.settings.coachLanguageHint}</span>
              </div>
              <select
                id="coach-language"
                value={settings.coachLanguage}
                disabled={status === 'saving'}
                onChange={(e) => {
                  const value = e.target.value;
                  if (isCoachLanguage(value)) save({ coachLanguage: value });
                }}
                className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground"
              >
                <option value="auto">{t.settings.auto}</option>
                {LOCALES.map((locale) => (
                  <option key={locale} value={locale}>{LANGUAGE_SELF_NAMES[locale]}</option>
                ))}
              </select>
            </div>
          </>
        )}
      </section>

      <BudgetSection />
      <section
        aria-labelledby="account-heading"
        className="flex max-w-[760px] flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="account-heading" className="text-base font-semibold">{t.settings.account}</h2>
          <span className="truncate text-sm text-muted-foreground">
            {session?.user.is_anonymous ? t.demo.visitor : session?.user.email}
          </span>
        </div>
        <Button variant="outline" className="h-11 rounded-xl px-[18px]" onClick={() => supabase.auth.signOut()}>
          {t.nav.signOut}
        </Button>
      </section>
    </>
  );
}
