'use client';

import type { Citation } from '@journal/shared';
import { useI18n } from '@/lib/i18n';

export function Citations({ citations }: { citations: Citation[] }) {
  const { t } = useI18n();
  return (
    <>
      {citations.map((c) => (
        <details key={`${c.title}/${c.heading}`} className="rounded-xl bg-muted px-3 py-2 text-[13px]">
          <summary className="cursor-pointer font-medium text-muted-foreground">
            {t.citations.source(c.title, c.heading)}
          </summary>
          {/* The knowledge base is in English, whatever the interface language. */}
          <blockquote lang="en" className="mt-2 whitespace-pre-wrap leading-relaxed">
            {c.quote}
          </blockquote>
        </details>
      ))}
    </>
  );
}
