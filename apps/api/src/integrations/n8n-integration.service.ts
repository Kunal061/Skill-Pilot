import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApplicationStatus } from '@prisma/client';
import axios from 'axios';
import { PrismaService } from '@/database/prisma.service';
import { createHmacSignature } from '@/common/signature.util';

type TriggerAnalysisResult = {
  mock: boolean;
  mode: 'deferred' | 'handled';
  finalStatus?: ApplicationStatus;
};

@Injectable()
export class N8nIntegrationService {
  private readonly logger = new Logger(N8nIntegrationService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async triggerAnalysis(input: { applicationId: string; userId: string; cvS3Key: string; cvUrl: string }): Promise<TriggerAnalysisResult> {
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } });

    const callbackBaseUrlRaw =
      this.configService.get<string>('N8N_CALLBACK_BASE_URL') ||
      this.configService.get<string>('API_BASE_URL') ||
      'http://localhost:3001';
    const callbackBaseUrl = callbackBaseUrlRaw.replace(/\/+$/, '');
    const callbackUrl = `${callbackBaseUrl}/api/webhooks/n8n/cv-analysis-completed`;
    const progressCallbackUrl = `${callbackBaseUrl}/api/webhooks/n8n/cv-analysis-progress`;

    const unsignedPayload = {
      applicationId: input.applicationId,
      userId: input.userId,
      cvS3Key: input.cvS3Key,
      cvUrl: input.cvUrl,
      targetRole: user?.targetRole || 'Full-Stack Developer',
      callbackUrl,
      progressCallbackUrl,
      timestamp: new Date().toISOString(),
    };

    const rawPayload = JSON.stringify(unsignedPayload);
    const secret = this.configService.get<string>('N8N_SHARED_SECRET') || '';
    const signature = createHmacSignature(secret, rawPayload);
    const payload = {
      ...unsignedPayload,
      signature,
    };

    const isMock = (this.configService.get<string>('MOCK_N8N') || 'false').toLowerCase() === 'true';

    if (isMock) {
      this.triggerMockCallback(input.applicationId, input.userId).catch((error) =>
        this.logger.error('Mock n8n callback failed', error),
      );
      return { mock: true, mode: 'deferred' };
    }

    const triggerUrl = this.configService.get<string>('N8N_TRIGGER_URL');
    if (!triggerUrl) {
      throw new Error('N8N_TRIGGER_URL is not configured');
    }

    const remoteTriggerUrl = /^https?:\/\//.test(triggerUrl) && !/localhost|127\.0\.0\.1|::1/.test(triggerUrl);
    const localCallbackUrl = /localhost|127\.0\.0\.1|::1/.test(callbackBaseUrl);
    if (remoteTriggerUrl && localCallbackUrl) {
      throw new Error(
        'Invalid callback URL for remote n8n: callback URL resolves to localhost. Set N8N_CALLBACK_BASE_URL to a public HTTPS URL.',
      );
    }

    const timeoutMs = Number(this.configService.get<string>('N8N_TRIGGER_TIMEOUT_MS') || '120000');

    const response = await axios.post(triggerUrl, payload, {
      headers: {
        'Content-Type': 'application/json',
        'x-n8n-signature': signature,
      },
      timeout: Number.isFinite(timeoutMs) ? timeoutMs : 120_000,
    });

    const callbackAckStatus = this.extractCallbackAckStatus(response.data);
    if (callbackAckStatus) {
      return { mock: false, mode: 'handled', finalStatus: callbackAckStatus };
    }

    const handledStatus = await this.tryDispatchCompletionFromResponse({
      responseData: response.data,
      expectedApplicationId: input.applicationId,
      expectedUserId: input.userId,
      fallbackCallbackUrl: callbackUrl,
      secret,
    });

    if (handledStatus) {
      return { mock: false, mode: 'handled', finalStatus: handledStatus };
    }

    return { mock: false, mode: 'deferred' };
  }

  private extractCallbackAckStatus(responseData: unknown): ApplicationStatus | null {
    const record = this.findObjectWithKey(responseData, 'received');
    if (!record) {
      return null;
    }

    if (record.received !== true || record.processed !== true) {
      return null;
    }

    const status = typeof record.status === 'string' ? record.status : null;
    if (status === ApplicationStatus.ANALYZED || status === ApplicationStatus.FAILED) {
      return status;
    }

    return null;
  }

  private async tryDispatchCompletionFromResponse(params: {
    responseData: unknown;
    expectedApplicationId: string;
    expectedUserId: string;
    fallbackCallbackUrl: string;
    secret: string;
  }): Promise<ApplicationStatus | null> {
    const container = this.findObjectWithKey(params.responseData, 'callbackPayload');
    if (!container) {
      return null;
    }

    const callbackPayload = this.extractBasicCallbackPayload(container.callbackPayload);
    if (!callbackPayload) {
      this.logger.warn('n8n responded with callbackPayload, but payload shape is invalid');
      return null;
    }

    if (
      callbackPayload.applicationId !== params.expectedApplicationId ||
      callbackPayload.userId !== params.expectedUserId
    ) {
      throw new Error('n8n returned callback payload for a mismatched application/user');
    }

    const internalBaseUrlRaw = this.configService.get<string>('API_BASE_URL') || 'http://localhost:3001';
    const internalBaseUrl = internalBaseUrlRaw.replace(/\/+$/, '');
    const internalCallbackUrl = `${internalBaseUrl}/api/webhooks/n8n/cv-analysis-completed`;

    const callbackUrlFromResponse = typeof container.callbackUrl === 'string' ? container.callbackUrl : undefined;
    const callbackRaw = JSON.stringify(callbackPayload.raw);
    const callbackSignature = createHmacSignature(params.secret, callbackRaw);
    const callbackUrls = [internalCallbackUrl, callbackUrlFromResponse, params.fallbackCallbackUrl].filter(
      (url): url is string => Boolean(url),
    );

    let posted = false;
    for (const callbackUrl of callbackUrls) {
      try {
        await axios.post(callbackUrl, callbackRaw, {
          headers: {
            'Content-Type': 'application/json',
            'x-n8n-signature': callbackSignature,
          },
          timeout: 15_000,
        });
        posted = true;
        break;
      } catch (error) {
        this.logger.warn(`Failed posting n8n returned callback payload to ${callbackUrl}`);
      }
    }

    if (!posted) {
      throw new Error('n8n returned callback payload but API could not ingest it');
    }

    return callbackPayload.status === 'failure' ? ApplicationStatus.FAILED : ApplicationStatus.ANALYZED;
  }

  private extractBasicCallbackPayload(payload: unknown): {
    applicationId: string;
    userId: string;
    status: 'success' | 'failure';
    raw: Record<string, unknown>;
  } | null {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return null;
    }

    const record = payload as Record<string, unknown>;
    const applicationId = typeof record.applicationId === 'string' ? record.applicationId : null;
    const userId = typeof record.userId === 'string' ? record.userId : null;
    const status = record.status === 'success' || record.status === 'failure' ? record.status : null;

    if (!applicationId || !userId || !status) {
      return null;
    }

    return {
      applicationId,
      userId,
      status,
      raw: record,
    };
  }

  private findObjectWithKey(value: unknown, requiredKey: string, depth = 0): Record<string, unknown> | null {
    if (depth > 5 || value == null) {
      return null;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const found = this.findObjectWithKey(item, requiredKey, depth + 1);
        if (found) {
          return found;
        }
      }
      return null;
    }

    if (typeof value !== 'object') {
      return null;
    }

    const record = value as Record<string, unknown>;
    if (requiredKey in record) {
      return record;
    }

    for (const nestedKey of ['json', 'data', 'body']) {
      if (nestedKey in record) {
        const found = this.findObjectWithKey(record[nestedKey], requiredKey, depth + 1);
        if (found) {
          return found;
        }
      }
    }

    return null;
  }

  private async triggerMockCallback(applicationId: string, userId: string) {
    const callbackBaseUrl =
      this.configService.get<string>('N8N_CALLBACK_BASE_URL') ||
      this.configService.get<string>('API_BASE_URL') ||
      'http://localhost:3001';
    const callbackUrl = `${callbackBaseUrl}/api/webhooks/n8n/cv-analysis-completed`;
    const secret = this.configService.get<string>('N8N_SHARED_SECRET') || '';

    const payload = {
      applicationId,
      userId,
      status: 'success',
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
          {
            name: 'Docker',
            category: 'devops',
            importance: 8,
            currentLevel: 1,
            targetLevel: 6,
            gapScore: 7.8,
            recommended: true,
          },
          {
            name: 'Testing',
            category: 'quality',
            importance: 8,
            currentLevel: 1,
            targetLevel: 6,
            gapScore: 7.9,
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

    const rawPayload = JSON.stringify(payload);
    const signature = createHmacSignature(secret, rawPayload);

    await new Promise((resolve) => setTimeout(resolve, 1500));
    await axios.post(callbackUrl, payload, {
      headers: {
        'Content-Type': 'application/json',
        'x-n8n-signature': signature,
      },
      timeout: 15_000,
    });
  }
}
