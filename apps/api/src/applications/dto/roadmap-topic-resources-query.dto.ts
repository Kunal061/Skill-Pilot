import { z } from 'zod';

export const roadmapTopicResourcesQuerySchema = z.object({
  order: z.enum(['relevance', 'viewCount', 'rating']).optional(),
  maxResults: z.coerce.number().int().min(1).max(5).optional(),
});

export type RoadmapTopicResourcesQueryDto = z.infer<typeof roadmapTopicResourcesQuerySchema>;

