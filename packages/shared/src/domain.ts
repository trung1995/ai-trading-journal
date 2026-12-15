export const SECTION_KEYS = ['market', 'session', 'setups', 'risk', 'stop_rules', 'psychology'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const DIARY_TYPES = ['pre_session', 'trade', 'post_session'] as const;
export type DiaryType = (typeof DIARY_TYPES)[number];

// Section names for prompts and logs. The UI takes its labels from the web's message dictionaries.
export const SECTION_NAMES: Record<SectionKey, string> = {
  market: 'Market and instruments',
  session: 'Sessions and trading hours',
  setups: 'Setups',
  risk: 'Risk management',
  stop_rules: 'Stop-trading rules',
  psychology: 'Psychology and personal rules',
};

// What each section means, for the model.
export const SECTION_TOPICS: Record<SectionKey, string> = {
  market: 'which markets and instruments the trader trades',
  session: 'trading sessions and hours',
  setups: 'entry setups and entry conditions',
  risk: 'risk management: risk per trade, position size, loss limits',
  stop_rules: 'when to stop trading for the day (not stop-loss orders inside a trade)',
  psychology: 'psychology and personal rules',
};