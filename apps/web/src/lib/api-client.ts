import axios from 'axios';
import { getToken } from './auth';
import type {
  Application,
  ApplicationSummary,
  ApplicationsQueryParams,
  ApplicationProgressResponse,
  AuthResponse,
  CvAnalysis,
  PaginatedApplicationsResponse,
  Recommendation,
  Roadmap,
  RoadmapTopicResources,
} from '@/types';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001/api',
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function extractError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message =
      (error.response?.data as { message?: string })?.message ||
      (error.response?.data as { error?: string })?.error ||
      error.message;
    return message;
  }
  return 'Unexpected error';
}

export const apiClient = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    targetRole?: string;
    experienceLevel?: string;
  }) {
    try {
      const { data } = await api.post<AuthResponse>('/auth/register', payload);
      return data;
    } catch (error) {
      throw new Error(extractError(error));
    }
  },

  async login(payload: { email: string; password: string }) {
    try {
      const { data } = await api.post<AuthResponse>('/auth/login', payload);
      return data;
    } catch (error) {
      throw new Error(extractError(error));
    }
  },

  async me() {
    try {
      const { data } = await api.get<{ user: AuthResponse['user'] }>('/auth/me');
      return data.user;
    } catch (error) {
      throw new Error(extractError(error));
    }
  },

  async createApplication(payload: { originalFileName: string; mimeType: string; fileSize: number }) {
    const { data } = await api.post<{ applicationId: string; status: string }>('/applications', payload);
    return data;
  },

  async listApplications() {
    const { data } = await api.get<Application[]>('/applications');
    return data;
  },

  async listApplicationsPaginated(params: ApplicationsQueryParams) {
    const { data } = await api.get<PaginatedApplicationsResponse>('/applications', { params });
    return data;
  },

  async listApplicationSkills(params: { q?: string; limit?: number }) {
    const { data } = await api.get<string[]>('/applications/skills', { params });
    return data;
  },

  async presignUpload(payload: { applicationId: string; fileName: string; mimeType: string }) {
    const { data } = await api.post<{ uploadUrl: string; s3Key: string; publicUrl: string }>('/uploads/presign', payload);
    return data;
  },

  async finalizeUpload(payload: {
    applicationId: string;
    s3Key: string;
    s3Url: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
  }) {
    const { data } = await api.post<{ applicationId: string; status: string }>('/uploads/finalize', payload);
    return data;
  },

  async getApplication(id: string) {
    const { data } = await api.get<ApplicationSummary>(`/applications/${id}`);
    return data;
  },

  async getAnalysis(id: string) {
    const { data } = await api.get<CvAnalysis | null>(`/applications/${id}/analysis`);
    return data;
  },

  async getRoadmap(id: string) {
    const { data } = await api.get<Roadmap | null>(`/applications/${id}/roadmap`);
    return data;
  },

  async getRoadmapTopicResources(
    applicationId: string,
    topicId: string,
    options?: { order?: 'relevance' | 'viewCount' | 'rating'; maxResults?: number },
  ) {
    const { data } = await api.get<RoadmapTopicResources>(
      `/applications/${applicationId}/roadmap/topics/${topicId}/resources`,
      { params: options },
    );
    return data;
  },

  async getRecommendations(id: string) {
    const { data } = await api.get<Recommendation[]>(`/applications/${id}/recommendations`);
    return data;
  },

  async getApplicationProgress(id: string, options?: { includeEvents?: boolean }) {
    const { data } = await api.get<ApplicationProgressResponse>(`/applications/${id}/progress`, {
      params: options,
    });
    return data;
  },
};

export { api };
