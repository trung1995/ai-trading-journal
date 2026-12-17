'use client';

import { useSession } from '@/lib/useSession';
import { supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

// Anonymous visitors ("Try the demo") see where they are and how long the sandbox lives.
export function DemoBanner() {
  const session = useSession();
  const { t } = useI18n();
  if (!session?.user.is_anonymous) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm text-accent-foreground"
    >
      <span>{t.demo.banner}</span>
      <button type="button" onClick={() => supabase.auth.signOut()} className="font-medium underline-offset-4 hover:underline">
        {t.demo.leave}
      </button>
    </div>
  );
}