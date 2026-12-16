import type { Locale } from '@journal/shared';
import type { Messages } from '@/lib/i18n/en';

export const INTL_LOCALE: Record<Locale, string> = { en: 'en-US', uk: 'uk-UA', ru: 'ru-RU' };

export type Formatters = {
  time: (iso: string) => string;
  day: (date: Date) => string;
  points: (n: number) => string;
  number: (n: number) => string;
  usd: (microUsd: number) => string;
};

export function makeFormatters(locale: Locale, t: Messages): Formatters {
  const tag = INTL_LOCALE[locale];
  const timeFmt = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit' });
  const dayFmt = new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long' });
  const pointsFmt = new Intl.NumberFormat(tag, { signDisplay: 'exceptZero', maximumFractionDigits: 2 });
  const numberFmt = new Intl.NumberFormat(tag, { maximumFractionDigits: 6, useGrouping: false });
  const usdFmt = new Intl.NumberFormat(tag, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 3 });

  return {
    time: (iso) => timeFmt.format(new Date(iso)),
    day: (date) => {
      const s = dayFmt.format(date);
      return s.charAt(0).toLocaleUpperCase(tag) + s.slice(1);
    },
    points: (n) => t.common.points(pointsFmt.format(n)),
    number: (n) => numberFmt.format(n),
    usd: (microUsd) => usdFmt.format(microUsd / 1_000_000),
  };
}

// How a date and a number look in a locale, for the language picker: "Oct 23 · 1,234.5".
export function formatSample(locale: Locale): string {
  const tag = INTL_LOCALE[locale];
  const date = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' }).format(new Date(2026, 9, 23));
  const number = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }).format(1234.5);
  return `${date} · ${number}`;
}

export const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
