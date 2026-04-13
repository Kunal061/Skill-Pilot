import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { PrismaService } from '@/database/prisma.service';

type OrderMode = 'relevance' | 'viewCount' | 'rating';

type YoutubeVideoResource = {
  id: string;
  title: string;
  channelTitle: string;
  url: string;
  thumbnailUrl: string | null;
  viewCount: number | null;
};

type YoutubeSearchLink = {
  label: string;
  url: string;
};

export type RoadmapTopicResourcesResponse = {
  topicId: string;
  topicTitle: string;
  actions: string[];
  alsoSkills: string[];
  youtube: {
    videos: YoutubeVideoResource[];
    searches: YoutubeSearchLink[];
    source: 'api' | 'search_only';
  };
};

type CacheEntry = {
  expiresAt: number;
  value: RoadmapTopicResourcesResponse;
};

@Injectable()
export class RoadmapResourcesService {
  private readonly logger = new Logger(RoadmapResourcesService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async getTopicResourcesForUser(params: {
    userId: string;
    applicationId: string;
    topicId: string;
    order?: OrderMode;
    maxResults?: number;
  }): Promise<RoadmapTopicResourcesResponse> {
    const order = params.order ?? 'relevance';
    const maxResults = Math.min(5, Math.max(1, params.maxResults ?? 3));

    const [user, topic] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: params.userId },
        select: { targetRole: true, experienceLevel: true },
      }),
      this.prisma.roadmapTopic.findFirst({
        where: {
          id: params.topicId,
          roadmap: {
            applicationId: params.applicationId,
          },
        },
        select: {
          id: true,
          title: true,
          category: true,
          difficulty: true,
          priority: true,
          estimatedHours: true,
          reason: true,
        },
      }),
    ]);

    if (!topic) {
      throw new NotFoundException('Roadmap topic not found');
    }

    const targetRole = user?.targetRole || 'your target role';
    const experienceLevel = user?.experienceLevel || 'Intermediate';

    const cacheKey = [
      params.applicationId,
      params.topicId,
      order,
      maxResults,
      targetRole,
      experienceLevel,
    ].join('|');

    const cached = this.getCached(cacheKey);
    if (cached) {
      return cached;
    }

    const baseQuery = this.buildYouTubeQuery({
      topicTitle: topic.title,
      targetRole,
      experienceLevel,
    });

    const searches = this.buildYouTubeSearchLinks(topic.title);

    const actions = this.buildActions({
      topicTitle: topic.title,
      targetRole,
      experienceLevel,
      difficulty: topic.difficulty,
      priority: topic.priority,
      estimatedHours: topic.estimatedHours,
    });

    const apiKey = (this.configService.get<string>('YOUTUBE_API_KEY') || '').trim();
    if (!apiKey) {
      const alsoSkills = this.buildAlsoSkills(topic.title);
      const response: RoadmapTopicResourcesResponse = {
        topicId: topic.id,
        topicTitle: topic.title,
        actions,
        alsoSkills,
        youtube: {
          videos: [],
          searches,
          source: 'search_only',
        },
      };
      this.setCached(cacheKey, response);
      return response;
    }

    try {
      const videos = await this.fetchYouTubeVideos({
        apiKey,
        query: baseQuery,
        order,
        maxResults,
      });

      const alsoSkills = this.buildAlsoSkills([topic.title, ...videos.map((video) => video.title)].join(' '));

      const response: RoadmapTopicResourcesResponse = {
        topicId: topic.id,
        topicTitle: topic.title,
        actions,
        alsoSkills,
        youtube: {
          videos,
          searches,
          source: 'api',
        },
      };

      this.setCached(cacheKey, response);
      return response;
    } catch (error) {
      this.logger.warn(`YouTube API failed; falling back to search links (${this.describeAxiosError(error)})`);
      const alsoSkills = this.buildAlsoSkills(topic.title);
      const response: RoadmapTopicResourcesResponse = {
        topicId: topic.id,
        topicTitle: topic.title,
        actions,
        alsoSkills,
        youtube: {
          videos: [],
          searches,
          source: 'search_only',
        },
      };
      this.setCached(cacheKey, response);
      return response;
    }
  }

  private describeAxiosError(error: unknown) {
    if (!axios.isAxiosError(error)) {
      return 'unknown error';
    }

    const status = error.response?.status;
    const responseData = error.response?.data as any;
    const message = responseData?.error?.message || responseData?.message || error.message;
    return `${status ?? 'no-status'}: ${message}`;
  }

  private getCached(key: string) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCached(key: string, value: RoadmapTopicResourcesResponse) {
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
  }

  private buildYouTubeQuery(params: { topicTitle: string; targetRole: string; experienceLevel: string }) {
    const topic = params.topicTitle;
    const role = params.targetRole;
    const level = params.experienceLevel;
    return `${topic} tutorial project for ${role} ${level}`;
  }

  private buildYouTubeSearchLinks(topicTitle: string): YoutubeSearchLink[] {
    const base = 'https://www.youtube.com/results?search_query=';
    const queries = [
      { label: 'Tutorial', q: `${topicTitle} tutorial` },
      { label: 'Project-based', q: `${topicTitle} project` },
      { label: 'Hindi tutorial', q: `${topicTitle} tutorial hindi` },
    ];

    return queries.map((item) => ({
      label: item.label,
      url: `${base}${encodeURIComponent(item.q)}`,
    }));
  }

  private buildActions(params: {
    topicTitle: string;
    targetRole: string;
    experienceLevel: string;
    difficulty: string | null;
    priority: string | null;
    estimatedHours: number | null;
  }) {
    const topic = params.topicTitle;
    const role = params.targetRole;
    const level = params.experienceLevel;
    const hours = params.estimatedHours ? `${params.estimatedHours}h` : '60–90m';

    const quickWin =
      level.toLowerCase().includes('beginner')
        ? `Quick win (${hours}): follow a beginner-friendly ${topic} walkthrough and write a 10-line cheat sheet you can reuse.`
        : `Quick win (${hours}): skim the ${topic} docs and create a one-page “gotchas + best practices” note for your interviews.`;

    const project = `Project: build a small ${topic} feature that matches a real ${role} workflow (ship it and push to GitHub).`;
    const practice = `Practice: complete 10 targeted ${topic} exercises (or a short quiz) and track what you got wrong.`;
    const proof = `Prove it: add a short case-study to your portfolio—what you built, tradeoffs, and how you would improve it.`;

    const priorityHint = params.priority ? ` (Priority: ${params.priority})` : '';
    return [quickWin + priorityHint, project, practice, proof];
  }

  private buildAlsoSkills(topicTitle: string) {
    const title = topicTitle.toLowerCase();
    const skills = new Set<string>();

    const add = (items: string[]) => items.forEach((item) => skills.add(item));

    if (/(react|next\.js|frontend|ui|tailwind)/.test(title)) {
      add(['TypeScript', 'Component design', 'State management', 'API integration', 'Accessibility']);
    }
    if (/(node|nestjs|express|backend|api)/.test(title)) {
      add(['REST APIs', 'Auth/JWT', 'Validation', 'Error handling', 'Performance basics']);
    }
    if (/(sql|postgres|database|prisma)/.test(title)) {
      add(['Data modeling', 'Indexes', 'Query optimization', 'Transactions', 'Migrations']);
    }
    if (/(system design|architecture|scalability|microservices)/.test(title)) {
      add(['Tradeoff analysis', 'Caching', 'Queues', 'Monitoring', 'Load balancing']);
    }
    if (/(aws|s3|cloud|deployment|docker|kubernetes)/.test(title)) {
      add(['CI/CD basics', 'Observability', 'Networking basics', 'Secrets management', 'Cost awareness']);
    }
    if (skills.size === 0) {
      add(['Problem decomposition', 'Debugging', 'Communication', 'Project planning']);
    }

    return Array.from(skills).slice(0, 6);
  }

  private async fetchYouTubeVideos(params: {
    apiKey: string;
    query: string;
    order: OrderMode;
    maxResults: number;
  }): Promise<YoutubeVideoResource[]> {
    const searchResp = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        key: params.apiKey,
        part: 'snippet',
        type: 'video',
        q: params.query,
        maxResults: params.maxResults,
        order: params.order,
        safeSearch: 'moderate',
      },
      timeout: 20_000,
    });

    const items: Array<{ id?: { videoId?: string }; snippet?: any }> = Array.isArray(searchResp.data?.items)
      ? searchResp.data.items
      : [];

    const videoIds = items.map((item) => item.id?.videoId).filter((id): id is string => Boolean(id));
    if (videoIds.length === 0) {
      return [];
    }

    const videosResp = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        key: params.apiKey,
        part: 'snippet,statistics',
        id: videoIds.join(','),
      },
      timeout: 20_000,
    });

    const enriched: Array<{ id: string; snippet?: any; statistics?: any }> = Array.isArray(videosResp.data?.items)
      ? videosResp.data.items
      : [];

    const byId = new Map(enriched.map((item) => [item.id, item]));

    return videoIds.map((id) => {
      const item = byId.get(id);
      const snippet = item?.snippet || {};
      const statistics = item?.statistics || {};
      const thumbs = snippet.thumbnails || {};
      const thumbUrl = thumbs.medium?.url || thumbs.high?.url || thumbs.default?.url || null;
      const viewCountRaw = typeof statistics.viewCount === 'string' ? Number(statistics.viewCount) : null;

      return {
        id,
        title: String(snippet.title || 'YouTube video'),
        channelTitle: String(snippet.channelTitle || 'YouTube'),
        url: `https://www.youtube.com/watch?v=${id}`,
        thumbnailUrl: thumbUrl,
        viewCount: Number.isFinite(viewCountRaw as number) ? (viewCountRaw as number) : null,
      };
    });
  }
}
