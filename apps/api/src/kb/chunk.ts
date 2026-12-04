import { createHash } from 'node:crypto';

export type Chunk = { position: number; heading: string; content: string };
export type ParsedDocument = { title: string; chunks: Chunk[] };

// About 500 tokens: English averages roughly 4 characters per token.
export const MAX_CHUNK_CHARS = 2000;

type Section = { heading: string; lines: string[] };

// Same text saved on Windows (CRLF) and macOS (LF) must produce the same hash.
export function normalize(markdown: string): string {
  return markdown.replace(/\r\n?/g, '\n').trim();
}

export function contentHash(markdown: string): string {
  return createHash('sha256').update(normalize(markdown)).digest('hex');
}

// One chunk per "##" section; a section longer than maxChars is split by paragraphs.
export function parseMarkdown(markdown: string, maxChars = MAX_CHUNK_CHARS): ParsedDocument {
  const lines = normalize(markdown).split('\n');
  const first = lines[0] ?? '';
  if (!first.startsWith('# ')) throw new Error('Document must start with a "# " title');
  const title = first.slice(2).trim();

  const sections: Section[] = [];
  let current: Section = { heading: title, lines: [] }; // text before the first "##" belongs to the title
  for (const line of lines.slice(1)) {
    if (line.startsWith('## ')) {
      sections.push(current);
      current = { heading: line.slice(3).trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  sections.push(current);

  const chunks: Chunk[] = [];
  for (const section of sections) {
    const parts = splitByParagraphs(section.lines.join('\n'), maxChars);
    parts.forEach((content, i) => {
      const heading = parts.length > 1 ? `${section.heading} (${i + 1})` : section.heading;
      chunks.push({ position: chunks.length, heading, content });
    });
  }
  return { title, chunks };
}

function splitByParagraphs(text: string, maxChars: number): string[] {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '');

  const parts: string[] = [];
  let buffer = '';
  for (const paragraph of paragraphs) {
    if (buffer !== '' && buffer.length + 2 + paragraph.length > maxChars) {
      parts.push(buffer);
      buffer = paragraph;
    } else {
      buffer = buffer === '' ? paragraph : `${buffer}\n\n${paragraph}`;
    }
  }
  if (buffer !== '') parts.push(buffer);
  return parts;
}

// The text we send to the embedding model: the heading path gives the vector its topic.
export function embeddingInput(title: string, chunk: Chunk): string {
  return `${title} › ${chunk.heading}\n${chunk.content}`;
}