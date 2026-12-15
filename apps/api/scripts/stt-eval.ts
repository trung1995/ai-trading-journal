import { readFile } from 'node:fs/promises';
import { transcribe } from '../src/ai/transcribe';

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
type Case = { file: string; expected: string; numbers: number[]; terms: (string | string[])[] };

const dir = new URL('../evals/stt/', import.meta.url);
const cases: Case[] = JSON.parse(await readFile(new URL('cases.json', dir), 'utf-8'));
const MODELS = ['gpt-4o-transcribe', 'gpt-4o-mini-transcribe'];

// числа из текста: «18 450» и «18450» — одно и то же, «1,0842» и «1.0842» — тоже
function numbersIn(text: string): number[] {
  return (text.match(/\d[\d\s]*(?:[.,]\d+)?/g) ?? [])
    .map((s) => Number(s.replace(/\s/g, '').replace(',', '.')));
}

for (const model of MODELS) {
  let numbersOk = 0, numbersTotal = 0, termsOk = 0, termsTotal = 0;
  console.log(`\n=== ${model} ===`);

  for (const c of cases) {
    const audio = new Blob([await readFile(new URL(`audio/${c.file}`, dir))]);
    const { text } = await transcribe(audio, c.file, { model, language: 'ru' }); // the eval recordings are in Russian

    const got = numbersIn(text);
    const missingNumbers = c.numbers.filter((n) => !got.includes(n));
    const missingTerms = c.terms.filter((t) => {
      const variants = Array.isArray(t) ? t : [t];
      return !variants.some((v) => norm(text).includes(norm(v)))
    });

    numbersOk += c.numbers.length - missingNumbers.length;
    numbersTotal += c.numbers.length;
    termsOk += c.terms.length - missingTerms.length;
    termsTotal += c.terms.length;

    const mark = missingNumbers.length || missingTerms.length ? '❌' : '✅';
    console.log(`${mark} ${c.file}: ${text}`);
    if (missingNumbers.length) console.log(`   числа: нет ${missingNumbers.join(', ')}`);
    if (missingTerms.length) {
      const shown = missingTerms.map((t) => (Array.isArray(t) ? t.join(' / ') : t));
      console.log(`   термины: нет ${shown.join(', ')}`);
    }
  }

  console.log(`Числа: ${numbersOk}/${numbersTotal}, термины: ${termsOk}/${termsTotal}`);
}