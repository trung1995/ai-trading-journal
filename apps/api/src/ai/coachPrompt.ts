import { readFile } from 'node:fs/promises';
import { SECTION_KEYS, SECTION_LABELS, type SectionKey, type PlanSectionInput } from '@journal/shared';

const RULES = await readFile(new URL('../../prompts/coach-rules.md', import.meta.url), 'utf-8');
const cache = { anthropic: { cacheControl: { type: 'ephemeral' as const } } };

type PlanRow = { sectionKey: SectionKey; content: PlanSectionInput };

export function formatPlan(rows: PlanRow[]): string {
  const byKey = new Map(rows.map(r => [r.sectionKey, r.content]))

  return SECTION_KEYS.map(key => {
    const text = byKey.get(key)?.text?.trim();
    return `${SECTION_LABELS[key]}: ${text || '(не заполнено)'}`
  }).join('\n')
}

function formatNow(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(now) + ` (${timeZone})`
}

export function buildCoachSystem(opts: { plan: PlanRow[]; screen: string; timeZone: string; now?: Date }) {
  return [
    { role: 'system' as const, content: RULES, providerOptions: cache },
    { role: 'system' as const, content: `<trading_plan>\n${formatPlan(opts.plan)}\n</trading_plan>`, providerOptions: cache },
    { role: 'system' as const, content: `Current screen: ${opts.screen}. Now: ${formatNow(opts.now ?? new Date(), opts.timeZone)}.` },
  ];
}