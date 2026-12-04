import { describe, expect, it } from 'vitest';
import { contentHash, embeddingInput, parseMarkdown } from './chunk';

const DOC = [
  '# Risk management',
  '',
  '## Position size',
  'Risk no more than 1–2%.',
  '',
  'Size follows the stop.',
  '',
  '## Stop-loss',
  'Set the stop before entering.',
  '',
  '## Empty section',
  '',
].join('\n');

describe('parseMarkdown', () => {
  it('splits a document into one chunk per "##" section and skips empty ones', () => {
    const { title, chunks } = parseMarkdown(DOC);
    expect(title).toBe('Risk management');
    expect(chunks.map((c) => c.heading)).toEqual(['Position size', 'Stop-loss']);
    expect(chunks.map((c) => c.position)).toEqual([0, 1]);
    expect(chunks[0]).toMatchObject({ content: 'Risk no more than 1–2%.\n\nSize follows the stop.' });
  });

  it('splits a long section by paragraphs and numbers the parts', () => {
    const doc = ['# T', '## Long', 'a'.repeat(30), '', 'b'.repeat(30), '', 'c'.repeat(30)].join('\n');
    const { chunks } = parseMarkdown(doc, 70);
    expect(chunks.map((c) => c.heading)).toEqual(['Long (1)', 'Long (2)']);
    expect(chunks.every((c) => c.content.length <= 70)).toBe(true);
  });

  it('puts text before the first "##" under the document title', () => {
    const { chunks } = parseMarkdown('# Intro doc\nSome intro.\n## A\nBody');
    expect(chunks[0]).toMatchObject({ heading: 'Intro doc', content: 'Some intro.' });
  });

  it('rejects a document without a "# " title', () => {
    expect(() => parseMarkdown('## No title\ntext')).toThrow('title');
  });
});

describe('contentHash', () => {
  it('ignores line-ending differences', () => {
    expect(contentHash('# T\r\n## A\r\ntext')).toBe(contentHash('# T\n## A\ntext'));
  });
});

describe('embeddingInput', () => {
  it('prefixes the chunk with the document title and heading', () => {
    const chunk = { position: 0, heading: 'Stop-loss', content: 'Set it.' };
    expect(embeddingInput('Risk management', chunk)).toBe('Risk management › Stop-loss\nSet it.');
  });
});