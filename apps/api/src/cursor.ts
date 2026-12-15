import { z } from 'zod';
import { AppError } from './errors';

const DiaryCursor = z.object({
  t: z.iso.datetime(),
  id: z.uuid(),
});
export type DiaryCursor = z.infer<typeof DiaryCursor>;

export function encodeCursor(cursor: DiaryCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeCursor(raw: string): DiaryCursor {
  try {
    const parsed = DiaryCursor.safeParse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf-8')));
    if (parsed.success) return parsed.data;
  } catch {
    // Invalid base64 or JSON gets the same answer as a wrong shape.
  }
  throw new AppError(400, 'bad_request', 'Invalid cursor');
}