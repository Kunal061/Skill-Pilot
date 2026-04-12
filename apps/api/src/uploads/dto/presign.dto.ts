import { z } from 'zod';

export const presignUploadSchema = z.object({
  applicationId: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.literal('application/pdf'),
});

export type PresignUploadDto = z.infer<typeof presignUploadSchema>;
