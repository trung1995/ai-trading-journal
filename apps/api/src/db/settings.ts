import { eq } from 'drizzle-orm';
import { DEFAULT_SETTINGS, type UserSettings, type UserSettingsPatch } from '@journal/shared';
import { db } from './client';
import { userSettings } from './schema';

const columns = { locale: userSettings.locale, coachLanguage: userSettings.coachLanguage };

export async function getSettings(userId: string): Promise<UserSettings> {
  const [row] = await db.select(columns).from(userSettings).where(eq(userSettings.userId, userId));
  return row ?? DEFAULT_SETTINGS;
}

// Insert on the first change, otherwise update only the fields in the patch.
export async function updateSettings(userId: string, patch: UserSettingsPatch): Promise<UserSettings> {
  const [row] = await db
    .insert(userSettings)
    .values({ userId, ...DEFAULT_SETTINGS, ...patch })
    .onConflictDoUpdate({ target: userSettings.userId, set: { ...patch, updatedAt: new Date() } })
    .returning(columns);
  if (!row) throw new Error('settings upsert returned no row');
  return row;
}
