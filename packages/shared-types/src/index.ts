import { z } from 'zod';

export const applicationStatusSchema = z.enum([
  'DRAFT',
  'UPLOAD_PENDING',
  'UPLOADED',
  'PROCESSING',
  'ANALYZED',
  'FAILED',
]);

export const extractedSkillSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional().nullable(),
  level: z.string().optional().nullable(),
  confidence: z.number().min(0).max(1).optional().nullable(),
});

export const skillGapSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional().nullable(),
  importance: z.number().int().optional().nullable(),
  currentLevel: z.number().int().optional().nullable(),
  targetLevel: z.number().int().optional().nullable(),
  gapScore: z.number().optional().nullable(),
  recommended: z.boolean().optional().default(false),
});

export const roadmapTopicSchema = z.object({
  title: z.string().min(1),
  category: z.string().optional().nullable(),
  difficulty: z.string().optional().nullable(),
  priority: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  estimatedHours: z.number().int().optional().nullable(),
  reason: z.string().optional().nullable(),
  sortOrder: z.number().int().optional().nullable(),
});

export const recommendationSchema = z.object({
  topicTitle: z.string().min(1),
  reason: z.string().optional().nullable(),
  score: z.number().optional().nullable(),
  type: z.string().optional().nullable(),
});

export const cvAnalysisPayloadSchema = z.object({
  summary: z.string().optional().nullable(),
  cvScore: z.number().int().optional().nullable(),
  atsScore: z.number().int().optional().nullable(),
  roleMatchScore: z.number().int().optional().nullable(),
  strongAreas: z.array(z.string()).optional().nullable(),
  weakAreas: z.array(z.string()).optional().nullable(),
  resumeFeedback: z.array(z.string()).optional().nullable(),
  extractedSkills: z.array(extractedSkillSchema).optional().default([]),
  skillGaps: z.array(skillGapSchema).optional().default([]),
  roadmap: z
    .object({
      title: z.string().min(1),
      summary: z.string().optional().nullable(),
      readinessScore: z.number().int().optional().nullable(),
      estimatedWeeks: z.number().int().optional().nullable(),
      topics: z.array(roadmapTopicSchema).optional().default([]),
    })
    .optional()
    .nullable(),
  recommendation: recommendationSchema.optional().nullable(),
});

export const n8nSuccessCallbackSchema = z.object({
  applicationId: z.string().min(1),
  userId: z.string().min(1),
  status: z.literal('success'),
  analysis: cvAnalysisPayloadSchema,
});

export const n8nFailureCallbackSchema = z.object({
  applicationId: z.string().min(1),
  userId: z.string().min(1),
  status: z.literal('failure'),
  error: z.string().min(1),
});

export const n8nCallbackSchema = z.union([
  n8nSuccessCallbackSchema,
  n8nFailureCallbackSchema,
]);

export const n8nProgressStageSchema = z.enum([
  'RECEIVED',
  'DOWNLOADING_CV',
  'EXTRACTING_TEXT',
  'RUNNING_AI',
  'PREPARING_CALLBACK',
  'SENDING_CALLBACK',
  'COMPLETED',
  'FAILED',
]);

export const n8nProgressPayloadSchema = z.object({
  applicationId: z.string().min(1),
  userId: z.string().min(1),
  stage: n8nProgressStageSchema,
  status: z.enum(['processing', 'success', 'failure']).default('processing'),
  percent: z.number().min(0).max(100).optional().nullable(),
  message: z.string().optional().nullable(),
  error: z.string().optional().nullable(),
  timestamp: z.string().optional().nullable(),
});

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;
export type N8nCallbackPayload = z.infer<typeof n8nCallbackSchema>;
export type CvAnalysisPayload = z.infer<typeof cvAnalysisPayloadSchema>;
export type N8nProgressPayload = z.infer<typeof n8nProgressPayloadSchema>;
export type N8nProgressStage = z.infer<typeof n8nProgressStageSchema>;
