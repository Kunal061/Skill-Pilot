import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApplicationStatus } from '@prisma/client';
import {
  n8nCallbackSchema,
  n8nProgressPayloadSchema,
  type CvAnalysisPayload,
} from '@skillpilot/shared-types';
import { PrismaService } from '@/database/prisma.service';
import { verifyHmacSignature, createHmacSignature } from '@/common/signature.util';
import { ApplicationsService } from '@/applications/applications.service';
import { S3UploadService } from '@/uploads/s3-upload.service';
import { CvAnalysisService } from '@/analysis/cv-analysis.service';
import { RoadmapService } from '@/roadmap/roadmap.service';
import { RecommendationService } from '@/recommendations/recommendation.service';

@Injectable()
export class N8nWebhookService {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly applicationsService: ApplicationsService,
    private readonly s3UploadService: S3UploadService,
    private readonly cvAnalysisService: CvAnalysisService,
    private readonly roadmapService: RoadmapService,
    private readonly recommendationService: RecommendationService,
  ) {}

  async handleCvAnalysisCompleted(params: {
    rawBody: string;
    payload: unknown;
    signature?: string;
  }) {
    const secret = this.configService.get<string>('N8N_SHARED_SECRET') || '';
    const signatureValid = Boolean(params.signature) && verifyHmacSignature(secret, params.rawBody, params.signature!);

    const webhookEvent = await this.prisma.webhookEvent.create({
      data: {
        source: 'n8n',
        eventType: 'cv-analysis-completed',
        applicationId: (params.payload as { applicationId?: string })?.applicationId,
        signatureValid,
        payload: params.payload as object,
      },
    });

    if (!signatureValid) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const normalizedPayload = this.normalizeCallbackPayload(params.payload);
    const parsed = n8nCallbackSchema.safeParse(normalizedPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const eventPayload = parsed.data;
    const application = await this.applicationsService.getApplicationById(eventPayload.applicationId);

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== eventPayload.userId) {
      throw new ForbiddenException('Payload user does not match application owner');
    }

    if (eventPayload.status === 'failure') {
      await this.prisma.$transaction(async (tx) => {
        await tx.application.update({
          where: { id: eventPayload.applicationId },
          data: { status: ApplicationStatus.FAILED },
        });
        await tx.webhookEvent.update({
          where: { id: webhookEvent.id },
          data: { processed: true },
        });
      });

      return {
        processed: true,
        status: ApplicationStatus.FAILED,
      };
    }

    const rawJsonS3Key = await this.tryUploadRawPayload(
      eventPayload.userId,
      eventPayload.applicationId,
      normalizedPayload,
    );

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.application.update({
          where: { id: eventPayload.applicationId },
          data: { status: ApplicationStatus.ANALYZED },
        });

        await this.cvAnalysisService.upsertFromN8n(
          eventPayload.applicationId,
          eventPayload.analysis as CvAnalysisPayload,
          rawJsonS3Key,
          tx,
        );
        await this.roadmapService.upsertFromN8n(
          eventPayload.applicationId,
          eventPayload.analysis as CvAnalysisPayload,
          tx,
        );
        await this.recommendationService.replaceFromN8n(
          eventPayload.applicationId,
          eventPayload.analysis as CvAnalysisPayload,
          tx,
        );

        await tx.webhookEvent.update({
          where: { id: webhookEvent.id },
          data: { processed: true },
        });
      });
    } catch (error) {
      await this.prisma.application.update({
        where: { id: eventPayload.applicationId },
        data: { status: ApplicationStatus.FAILED },
      });
      throw error;
    }

    return {
      processed: true,
      status: ApplicationStatus.ANALYZED,
    };
  }

  async handleCvAnalysisProgress(params: {
    rawBody: string;
    payload: unknown;
    signature?: string;
  }) {
    const secret = this.configService.get<string>('N8N_SHARED_SECRET') || '';
    const signatureValid = Boolean(params.signature) && verifyHmacSignature(secret, params.rawBody, params.signature!);

    const webhookEvent = await this.prisma.webhookEvent.create({
      data: {
        source: 'n8n',
        eventType: 'cv-analysis-progress',
        applicationId: (params.payload as { applicationId?: string })?.applicationId,
        signatureValid,
        payload: params.payload as object,
      },
    });

    if (!signatureValid) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const parsed = n8nProgressPayloadSchema.safeParse(params.payload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const progressPayload = parsed.data;
    const application = await this.applicationsService.getApplicationById(progressPayload.applicationId);

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.userId !== progressPayload.userId) {
      throw new ForbiddenException('Payload user does not match application owner');
    }

    const shouldFail = progressPayload.status === 'failure' || progressPayload.stage === 'FAILED';
    const nextStatus = shouldFail ? ApplicationStatus.FAILED : ApplicationStatus.PROCESSING;

    if (application.status !== ApplicationStatus.ANALYZED && application.status !== nextStatus) {
      await this.prisma.application.update({
        where: { id: application.id },
        data: { status: nextStatus },
      });
    }

    await this.prisma.webhookEvent.update({
      where: { id: webhookEvent.id },
      data: { processed: true },
    });

    return {
      processed: true,
      status: shouldFail ? ApplicationStatus.FAILED : ApplicationStatus.PROCESSING,
    };
  }

  async processMockSuccess(applicationId: string, userId: string) {
    const payload = this.createMockSuccessPayload(applicationId, userId);
    const raw = JSON.stringify(payload);
    const secret = this.configService.get<string>('N8N_SHARED_SECRET') || '';
    const signature = createHmacSignature(secret, raw);

    return this.handleCvAnalysisCompleted({
      rawBody: raw,
      payload,
      signature,
    });
  }

  private async tryUploadRawPayload(userId: string, applicationId: string, payload: unknown) {
    const key = `analysis/${userId}/${applicationId}/cv-analysis.json`;

    try {
      await this.s3UploadService.uploadJson({
        key,
        payload,
      });
      return key;
    } catch {
      return undefined;
    }
  }

  private createMockSuccessPayload(applicationId: string, userId: string) {
    return {
      applicationId,
      userId,
      status: 'success' as const,
      analysis: {
        summary: 'Candidate has strong frontend skills but gaps in backend infrastructure and testing.',
        cvScore: 78,
        atsScore: 74,
        roleMatchScore: 69,
        strongAreas: ['HTML', 'CSS', 'React'],
        weakAreas: ['PostgreSQL', 'Docker', 'Testing'],
        extractedSkills: [
          { name: 'HTML', category: 'frontend', level: 'advanced', confidence: 0.98 },
          { name: 'CSS', category: 'frontend', level: 'advanced', confidence: 0.96 },
          { name: 'JavaScript', category: 'frontend', level: 'intermediate', confidence: 0.95 },
          { name: 'React', category: 'frontend', level: 'intermediate', confidence: 0.92 },
          { name: 'Node.js', category: 'backend', level: 'beginner', confidence: 0.71 },
        ],
        skillGaps: [
          {
            name: 'TypeScript',
            category: 'frontend',
            importance: 9,
            currentLevel: 2,
            targetLevel: 7,
            gapScore: 8.4,
            recommended: true,
          },
          {
            name: 'PostgreSQL',
            category: 'database',
            importance: 10,
            currentLevel: 1,
            targetLevel: 7,
            gapScore: 9.1,
            recommended: true,
          },
        ],
        resumeFeedback: [
          'Add measurable achievements.',
          'Include backend project impact.',
          'Highlight deployment and testing experience.',
        ],
        roadmap: {
          title: 'Full-Stack Career Recovery Plan',
          summary: 'Focus on backend, database, and deployment fundamentals.',
          readinessScore: 52,
          estimatedWeeks: 12,
          topics: [
            {
              title: 'TypeScript Fundamentals',
              category: 'frontend',
              difficulty: 'beginner',
              priority: 'high',
              status: 'available',
              estimatedHours: 8,
              reason: 'Improves code quality and is expected in modern full-stack roles.',
              sortOrder: 1,
            },
            {
              title: 'PostgreSQL Basics and Joins',
              category: 'database',
              difficulty: 'beginner',
              priority: 'high',
              status: 'available',
              estimatedHours: 10,
              reason: 'Needed for backend interviews and real-world full-stack apps.',
              sortOrder: 2,
            },
          ],
        },
        recommendation: {
          topicTitle: 'PostgreSQL Basics and Joins',
          reason: 'Highest skill gap and critical for backend progression.',
          score: 9.4,
          type: 'NEXT_TOPIC',
        },
      },
    };
  }

  private normalizeCallbackPayload(payload: unknown): unknown {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return payload;
    }

    const record = payload as Record<string, unknown>;
    if (record.status !== 'success') {
      return payload;
    }

    const analysisValue = record.analysis;
    if (!analysisValue || typeof analysisValue !== 'object' || Array.isArray(analysisValue)) {
      return payload;
    }

    const analysis = { ...(analysisValue as Record<string, unknown>) };
    if (Array.isArray(analysis.extractedSkills)) {
      analysis.extractedSkills = analysis.extractedSkills.map((skill) => {
        if (!skill || typeof skill !== 'object' || Array.isArray(skill)) {
          return skill;
        }
        const entry = { ...(skill as Record<string, unknown>) };
        const normalizedConfidence = this.normalizeConfidence(entry.confidence);
        if (normalizedConfidence !== null) {
          entry.confidence = normalizedConfidence;
        }
        return entry;
      });
    }

    return {
      ...record,
      analysis,
    };
  }

  private normalizeConfidence(value: unknown): number | null {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return null;
    }

    if (value > 1 && value <= 100) {
      return Math.max(0, Math.min(1, value / 100));
    }

    return Math.max(0, Math.min(1, value));
  }
}
