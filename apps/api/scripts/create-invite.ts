import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { db, sql } from '../src/db/client';
import { inviteCodes } from '../src/db/schema';
import { toMicroUsd } from '../src/cost';

// Usage: pnpm tsx scripts/create-invite.ts --note "Andrii" [--budget 0.5] [--uses 1] [--count 1]
// Writes to the database in DATABASE_URL (.env = dev).

// Easy to read aloud and type: no 0/O and 1/I/L.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newCode(): string {
  // byte % 31 is slightly uneven; fine for invite codes, which are not secrets of high value.
  const chars = [...randomBytes(8)].map((b) => ALPHABET.charAt(b % ALPHABET.length)).join('');
  return `TJ-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

const Args = z.object({
  note: z.string().min(1).optional(),
  budget: z.coerce.number().nonnegative().default(0.5),
  uses: z.coerce.number().int().positive().default(1),
  count: z.coerce.number().int().positive().max(50).default(1),
});

const { values } = parseArgs({
  options: {
    note: { type: 'string' },
    budget: { type: 'string' },
    uses: { type: 'string' },
    count: { type: 'string' },
  },
});
const args = Args.parse(values);

const rows = Array.from({ length: args.count }, () => ({
  code: newCode(),
  budgetMicroUsd: toMicroUsd(args.budget),
  maxUses: args.uses,
  note: args.note ?? null,
}));

await db.insert(inviteCodes).values(rows);
for (const row of rows) console.log(row.code);
console.log(`${rows.length} code(s), $${args.budget} each, ${args.uses} use(s) per code`);

await sql.end();