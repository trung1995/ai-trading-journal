export const SECTION_KEYS = ['market', 'session', 'setups', 'risk', 'stop_rules', 'psychology'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const DIARY_TYPES = ['pre_session', 'trade', 'post_session'] as const;
export type DiaryType = (typeof DIARY_TYPES)[number];