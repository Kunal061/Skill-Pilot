import { z } from 'zod';

export const finalizeUploadSchema = z.object({
  applicationId: z.string().min(1),
  s3Key: z.string().min(1),
  s3Url: z.string().url(),
  originalFileName: z.string().min(1),
  mimeType: z.literal('application/pdf'),
  fileSize: z.number().int().positive(),
});

export type FinalizeUploadDto = z.infer<typeof finalizeUploadSchema>;
