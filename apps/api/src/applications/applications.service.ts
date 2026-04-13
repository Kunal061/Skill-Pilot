import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';

const PROCESSING_STAGE_ORDER = [
  'RECEIVED',
  'DOWNLOADING_CV',
  'EXTRACTING_TEXT',
  'RUNNING_AI',
  'PREPARING_CALLBACK',
  'SENDING_CALLBACK',
  'COMPLETED',
  'FAILED',
] as const;

const PROGRESS_EVENT_SOURCES = ['n8n', 'system'] as const;
const PROGRESS_EVENT_TYPES = ['cv-analysis-progress', 'cv-analysis-completed'] as const;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

type ProcessingStage = (typeof PROCESSING_STAGE_ORDER)[number];
type ProgressStatus = 'processing' | 'success' | 'failure';

type ProgressEvent = {
  stage: ProcessingStage;
  status: ProgressStatus;
  percent: number;
  message: string | null;
  error: string | null;
  createdAt: string;
};

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createApplication(userId: string, data: { originalFileName: string; mimeType: string; fileSize: number }) {
    const application = await this.prisma.application.create({
      data: {
        userId,
        status: ApplicationStatus.UPLOAD_PENDING,
        originalFileName: data.originalFileName,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
      },
    });

    return {
      applicationId: application.id,
      status: application.status,
    };
  }

  async getUserApplications(userId: string, params?: { status?: ApplicationStatus; skill?: string }) {
    return this.prisma.application.findMany({
      where: this.buildUserApplicationsWhere(userId, params?.status, params?.skill),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async getUserApplicationsPaginated(
    userId: string,
    params: { page: number; pageSize: number; status?: ApplicationStatus; skill?: string },
  ) {
    const page = Math.max(1, params.page);
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, params.pageSize || DEFAULT_PAGE_SIZE));
    const where = this.buildUserApplicationsWhere(userId, params.status, params.skill);

    const [total, items] = await this.prisma.$transaction([
      this.prisma.application.count({ where }),
      this.prisma.application.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const totalPages = total > 0 ? Math.ceil(total / pageSize) : 1;

    return {
      items,
      page,
      pageSize,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }

  async getApplicationSummaryForUser(applicationId: string, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        userId: true,
        status: true,
        originalFileName: true,
        s3Key: true,
        s3Url: true,
        fileSize: true,
        mimeType: true,
        uploadedAt: true,
        createdAt: true,
        updatedAt: true,
        analysis: {
          select: {
            cvScore: true,
            atsScore: true,
            roleMatchScore: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return application;
  }

  async getApplicationAnalysisForUser(applicationId: string, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        userId: true,
        analysis: {
          include: {
            extractedSkills: true,
            skillGaps: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return application.analysis;
  }

  async getApplicationRoadmapForUser(applicationId: string, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        userId: true,
        roadmap: {
          include: {
            topics: {
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return application.roadmap;
  }

  async getApplicationRecommendationsForUser(applicationId: string, userId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        userId: true,
        recommendations: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return application.recommendations;
  }

  async getApplicationById(applicationId: string) {
    return this.prisma.application.findUnique({
      where: { id: applicationId },
    });
  }

  async ensureOwnership(applicationId: string, userId: string) {
    const application = await this.getApplicationById(applicationId);
    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== userId) {
      throw new ForbiddenException('Application does not belong to current user');
    }

    return application;
  }

  async updateAfterFinalize(
    applicationId: string,
    userId: string,
    data: {
      s3Key: string;
      s3Url: string;
      originalFileName: string;
      mimeType: string;
      fileSize: number;
    },
  ) {
    await this.ensureOwnership(applicationId, userId);

    return this.prisma.application.update({
      where: { id: applicationId },
      data: {
        status: ApplicationStatus.UPLOADED,
        s3Key: data.s3Key,
        s3Url: data.s3Url,
        originalFileName: data.originalFileName,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
        uploadedAt: new Date(),
      },
    });
  }

  async updateStatus(applicationId: string, status: ApplicationStatus, tx?: Prisma.TransactionClient) {
    const prismaClient = tx ?? this.prisma;
    return prismaClient.application.update({
      where: { id: applicationId },
      data: { status },
    });
  }

  async getApplicationProgressForUser(
    applicationId: string,
    userId: string,
    options?: { includeEvents?: boolean },
  ) {
    const application = await this.ensureOwnership(applicationId, userId);
    const includeEvents = options?.includeEvents ?? true;

    const progressEventWhere: Prisma.WebhookEventWhereInput = {
      applicationId,
      source: {
        in: [...PROGRESS_EVENT_SOURCES],
      },
      eventType: {
        in: [...PROGRESS_EVENT_TYPES],
      },
    };

    let latestEvent: ProgressEvent | null = null;
    let normalizedEvents: ProgressEvent[] = [];

    if (includeEvents) {
      const events = await this.prisma.webhookEvent.findMany({
        where: progressEventWhere,
        orderBy: { createdAt: 'asc' },
      });

      normalizedEvents = events
        .map((event) => this.normalizeProgressEvent(event.eventType, event.payload, event.createdAt))
        .filter((event): event is ProgressEvent => Boolean(event));

      latestEvent = normalizedEvents[normalizedEvents.length - 1] ?? null;
    } else {
      const latestDbEvent = await this.prisma.webhookEvent.findFirst({
        where: progressEventWhere,
        orderBy: { createdAt: 'desc' },
      });

      latestEvent = latestDbEvent
        ? this.normalizeProgressEvent(latestDbEvent.eventType, latestDbEvent.payload, latestDbEvent.createdAt)
        : null;
    }

    const fallback = this.getFallbackProgress(application.status);
    const current = latestEvent ?? fallback;

    return {
      applicationId,
      applicationStatus: application.status,
      progress: current,
      events: includeEvents ? normalizedEvents : [],
    };
  }

  private buildUserApplicationsWhere(
    userId: string,
    status?: ApplicationStatus,
    skill?: string,
  ): Prisma.ApplicationWhereInput {
    const where: Prisma.ApplicationWhereInput = {
      userId,
    };

    if (status) {
      where.status = status;
    }

    if (skill) {
      where.analysis = {
        extractedSkills: {
          some: {
            name: {
              contains: skill,
              mode: 'insensitive',
            },
          },
        },
      };
    }

    return where;
  }

  async listSkillNamesForUser(userId: string, params?: { q?: string; limit?: number }) {
    const limit = Math.min(50, Math.max(1, params?.limit ?? 10));
    const q = params?.q;

    const skills = await this.prisma.extractedSkill.findMany({
      where: {
        analysis: {
          application: {
            userId,
          },
        },
        ...(q
          ? {
              name: {
                contains: q,
                mode: 'insensitive',
              },
            }
          : {}),
      },
      select: {
        name: true,
      },
      distinct: ['name'],
      orderBy: {
        name: 'asc',
      },
      take: limit,
    });

    return skills.map((skill) => skill.name);
  }

  private normalizeProgressEvent(eventType: string, payload: Prisma.JsonValue, createdAt: Date): ProgressEvent | null {
    const objectPayload = this.asObject(payload);

    if (eventType === 'cv-analysis-progress') {
      const stage = this.normalizeStage(objectPayload.stage);
      const status = this.normalizeProgressStatus(objectPayload.status);
      return {
        stage,
        status,
        percent: this.getPercent(objectPayload.percent, stage),
        message: this.asString(objectPayload.message),
        error: this.asString(objectPayload.error),
        createdAt: createdAt.toISOString(),
      };
    }

    if (eventType === 'cv-analysis-completed') {
      const callbackStatus = this.asString(objectPayload.status);
      const isFailure = callbackStatus === 'failure';
      return {
        stage: isFailure ? 'FAILED' : 'COMPLETED',
        status: isFailure ? 'failure' : 'success',
        percent: 100,
        message: isFailure ? 'Analysis failed.' : 'Analysis completed.',
        error: isFailure ? this.asString(objectPayload.error) : null,
        createdAt: createdAt.toISOString(),
      };
    }

    return null;
  }

  private getFallbackProgress(status: ApplicationStatus): ProgressEvent {
    if (status === ApplicationStatus.ANALYZED) {
      return {
        stage: 'COMPLETED',
        status: 'success',
        percent: 100,
        message: 'Analysis completed.',
        error: null,
        createdAt: new Date().toISOString(),
      };
    }

    if (status === ApplicationStatus.FAILED) {
      return {
        stage: 'FAILED',
        status: 'failure',
        percent: 100,
        message: 'Analysis failed.',
        error: null,
        createdAt: new Date().toISOString(),
      };
    }

    return {
      stage: 'RECEIVED',
      status: 'processing',
      percent: status === ApplicationStatus.UPLOAD_PENDING ? 5 : 15,
      message: 'Queued for AI workflow.',
      error: null,
      createdAt: new Date().toISOString(),
    };
  }

  private asObject(value: Prisma.JsonValue): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  }

  private asString(value: unknown): string | null {
    return typeof value === 'string' && value.trim().length > 0 ? value : null;
  }

  private normalizeProgressStatus(value: unknown): ProgressStatus {
    if (value === 'success' || value === 'failure') {
      return value;
    }
    return 'processing';
  }

  private normalizeStage(value: unknown): ProcessingStage {
    if (typeof value !== 'string') {
      return 'RECEIVED';
    }

    if (PROCESSING_STAGE_ORDER.includes(value as ProcessingStage)) {
      return value as ProcessingStage;
    }

    return 'RECEIVED';
  }

  private getPercent(value: unknown, stage: ProcessingStage): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Math.max(0, Math.min(100, value));
    }

    const defaultPercentByStage: Record<ProcessingStage, number> = {
      RECEIVED: 10,
      DOWNLOADING_CV: 25,
      EXTRACTING_TEXT: 40,
      RUNNING_AI: 65,
      PREPARING_CALLBACK: 80,
      SENDING_CALLBACK: 90,
      COMPLETED: 100,
      FAILED: 100,
    };

    return defaultPercentByStage[stage];
  }
}
