import { z } from 'zod';

export const listSkillsQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((value) => (typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined)),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export type ListSkillsQueryDto = z.infer<typeof listSkillsQuerySchema>;

