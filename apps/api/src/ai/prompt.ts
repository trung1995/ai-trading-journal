import { readFile } from 'node:fs/promises';

const dir = new URL('../../prompts/', import.meta.url);

export const systemPrompt = await readFile(new URL('system-prompt.md', dir), 'utf-8');
export const traderProfile = await readFile(new URL('trader-profile.md', dir), 'utf-8');

export const coachSystem = `${systemPrompt}\n\n${traderProfile}`;