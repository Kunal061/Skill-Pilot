import { z } from 'zod';

export const createApplicationSchema = z.object({
  originalFileName: z.string().min(1),
  mimeType: z.literal('application/pdf'),
  fileSize: z.number().int().positive(),
});

export type CreateApplicationDto = z.infer<typeof createApplicationSchema>;
