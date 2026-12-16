import { z } from 'zod';

// Money in integer micro-dollars; limit null means no limit.
export const UsageSummary = z.object({
  spentMicroUsd: z.number().int().nonnegative(),
  limitMicroUsd: z.number().int().nonnegative().nullable(),
});
export type UsageSummary = z.infer<typeof UsageSummary>;