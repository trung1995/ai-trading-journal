import { describe, it, expect } from 'vitest';
import { formatPlan, replyLanguageRule } from './coachPrompt';

describe('formatPlan', () => {
  it('lists every section in English, marking empty ones', () => {
    const text = formatPlan([{ sectionKey: 'risk', content: { text: ' 1% per trade ' } }]);

    expect(text).toContain('Risk management: 1% per trade');
    expect(text).toContain('Setups: (not filled in)');
  });
});

describe('replyLanguageRule', () => {
  it("follows the trader's message when the language is automatic", () => {
    expect(replyLanguageRule('auto')).toContain("trader's last message");
  });

  it('names the chosen language', () => {
    expect(replyLanguageRule('uk')).toContain('Ukrainian');
  });
});
