export const SECTION_KEYS = ['market', 'session', 'setups', 'risk', 'stop_rules', 'psychology'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const DIARY_TYPES = ['pre_session', 'trade', 'post_session'] as const;
export type DiaryType = (typeof DIARY_TYPES)[number];

export const SECTION_LABELS: Record<SectionKey, string> = {
  market: 'Рынок и инструмент',
  session: 'Сессии / время торговли',
  setups: 'Сетапы',
  risk: 'Риск-менеджмент',
  stop_rules: 'Правила остановки торговли',
  psychology: 'Психология / личные правила',
}