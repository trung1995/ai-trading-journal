import { z } from 'zod';

// Interface languages. English is the default for new users.
export const LOCALES = ['en', 'uk', 'ru'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

// 'auto' = the coach replies in the language of the trader's message.
export const COACH_LANGUAGES = ['auto', ...LOCALES] as const;
export type CoachLanguage = (typeof COACH_LANGUAGES)[number];

// Language names for prompts; the UI shows each language in its own name.
export const LANGUAGE_NAMES: Record<Locale, string> = {
  en: 'English',
  uk: 'Ukrainian',
  ru: 'Russian',
};

export const UserSettings = z.object({
  locale: z.enum(LOCALES),
  coachLanguage: z.enum(COACH_LANGUAGES),
});
export type UserSettings = z.infer<typeof UserSettings>;

export const DEFAULT_SETTINGS: UserSettings = { locale: DEFAULT_LOCALE, coachLanguage: 'auto' };

// PATCH body: any subset of the settings, but not an empty object.
export const UserSettingsPatch = UserSettings.partial().refine(
  (patch) => Object.keys(patch).length > 0,
  'At least one setting is required',
);
export type UserSettingsPatch = z.infer<typeof UserSettingsPatch>;
