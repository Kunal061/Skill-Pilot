export type ApplicationStatus =
  | 'DRAFT'
  | 'UPLOAD_PENDING'
  | 'UPLOADED'
  | 'PROCESSING'
  | 'ANALYZED'
  | 'FAILED';

export interface User {
  id: string;
  name: string;
  email: string;
  targetRole?: string | null;
  experienceLevel?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Application {
  id: string;
  userId: string;
  status: ApplicationStatus;
  originalFileName?: string | null;
  s3Key?: string | null;
  s3Url?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  uploadedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationSummaryAnalysis {
  cvScore?: number | null;
  atsScore?: number | null;
  roleMatchScore?: number | null;
}

export interface ApplicationSummary extends Application {
  analysis: ApplicationSummaryAnalysis | null;
}

export interface ApplicationsQueryParams {
  page: number;
  pageSize: number;
  status?: ApplicationStatus;
  skill?: string;
}

export interface PaginatedApplicationsResponse {
  items: Application[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ExtractedSkill {
  id: string;
  name: string;
  category?: string | null;
  level?: string | null;
  confidence?: number | null;
}

export interface SkillGap {
  id: string;
  name: string;
  category?: string | null;
  importance?: number | null;
  currentLevel?: number | null;
  targetLevel?: number | null;
  gapScore?: number | null;
  recommended: boolean;
}

export interface CvAnalysis {
  id: string;
  summary?: string | null;
  cvScore?: number | null;
  atsScore?: number | null;
  roleMatchScore?: number | null;
  strongAreas?: string[] | null;
  weakAreas?: string[] | null;
  resumeFeedback?: string[] | null;
  extractedSkills: ExtractedSkill[];
  skillGaps: SkillGap[];
}

export interface RoadmapTopic {
  id: string;
  title: string;
  category?: string | null;
  difficulty?: string | null;
  priority?: string | null;
  status?: string | null;
  estimatedHours?: number | null;
  reason?: string | null;
  sortOrder?: number | null;
}

export interface Roadmap {
  id: string;
  title: string;
  summary?: string | null;
  readinessScore?: number | null;
  estimatedWeeks?: number | null;
  topics: RoadmapTopic[];
}

export interface YoutubeVideoResource {
  id: string;
  title: string;
  channelTitle: string;
  url: string;
  thumbnailUrl?: string | null;
  viewCount?: number | null;
}

export interface YoutubeSearchLink {
  label: string;
  url: string;
}

export interface RoadmapTopicResources {
  topicId: string;
  topicTitle: string;
  actions: string[];
  alsoSkills: string[];
  youtube: {
    videos: YoutubeVideoResource[];
    searches: YoutubeSearchLink[];
    source: 'api' | 'search_only';
  };
}

export interface Recommendation {
  id: string;
  topicTitle: string;
  reason?: string | null;
  score?: number | null;
  type?: string | null;
  createdAt: string;
}

export interface ApplicationDetail extends Application {
  analysis: CvAnalysis | null;
  roadmap: Roadmap | null;
  recommendations: Recommendation[];
}

export type ProcessingStage =
  | 'RECEIVED'
  | 'DOWNLOADING_CV'
  | 'EXTRACTING_TEXT'
  | 'RUNNING_AI'
  | 'PREPARING_CALLBACK'
  | 'SENDING_CALLBACK'
  | 'COMPLETED'
  | 'FAILED';

export type ProgressStatus = 'processing' | 'success' | 'failure';

export interface ApplicationProgressEvent {
  stage: ProcessingStage;
  status: ProgressStatus;
  percent: number;
  message: string | null;
  error: string | null;
  createdAt: string;
}

export interface ApplicationProgressResponse {
  applicationId: string;
  applicationStatus: ApplicationStatus;
  progress: ApplicationProgressEvent;
  events: ApplicationProgressEvent[];
}
