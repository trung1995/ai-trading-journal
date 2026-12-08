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

// What each section means, for the model. Labels are for the UI; topics are for prompts.
export const SECTION_TOPICS: Record<SectionKey, string> = {
  market: 'which markets and instruments the trader trades',
  session: 'trading sessions and hours',
  setups: 'entry setups and entry conditions',
  risk: 'risk management: risk per trade, position size, loss limits',
  stop_rules: 'when to stop trading for the day (not stop-loss orders inside a trade)',
  psychology: 'psychology and personal rules',
};