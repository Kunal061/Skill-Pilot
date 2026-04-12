import { z } from 'zod';

export const getProgressQuerySchema = z.object({
  includeEvents: z.preprocess((value) => {
    if (value === undefined) {
      return true;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true') {
        return true;
      }
      if (normalized === 'false') {
        return false;
      }
    }

    return value;
  }, z.boolean()),
});

export type GetProgressQueryDto = z.infer<typeof getProgressQuerySchema>;
