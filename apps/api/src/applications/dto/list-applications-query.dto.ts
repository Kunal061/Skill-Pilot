import { ApplicationStatus } from '@prisma/client';
import { z } from 'zod';

export const listApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(50).optional(),
  status: z.nativeEnum(ApplicationStatus).optional(),
});

export type ListApplicationsQueryDto = z.infer<typeof listApplicationsQuerySchema>;
