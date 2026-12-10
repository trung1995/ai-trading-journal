import type { Citation } from '@journal/shared';

export function Citations({ citations }: { citations: Citation[] }) {
  return (
    <>
      {citations.map((c) => (
        <details key={`${c.title}/${c.heading}`} className="rounded-xl bg-muted px-3 py-2 text-[13px]">
          <summary className="cursor-pointer font-medium text-muted-foreground">
            Источник: {c.title} › {c.heading}
          </summary>
          <blockquote lang="en" className="mt-2 whitespace-pre-wrap leading-relaxed">
            {c.quote}
          </blockquote>
        </details>
      ))}
    </>
  );
}