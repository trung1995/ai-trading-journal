import { readFile } from 'node:fs/promises';

const dir = new URL('../../prompts/', import.meta.url);

export const coachSystem = await readFile(new URL('coach-rules.md', dir), 'utf-8');