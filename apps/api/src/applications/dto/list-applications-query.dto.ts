import { ApplicationStatus } from '@prisma/client';
import { z } from 'zod';

export const listApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(50).optional(),
  status: z.nativeEnum(ApplicationStatus).optional(),
  skill: z
    .string()
    .optional()
    .transform((value) => (typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined)),
});

export type ListApplicationsQueryDto = z.infer<typeof listApplicationsQuerySchema>;
