import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { ApplicationsService } from '@/applications/applications.service';
import { N8nIntegrationService } from '@/integrations/n8n-integration.service';
import { PrismaService } from '@/database/prisma.service';
import { FinalizeUploadDto } from './dto/finalize-upload.dto';
import { PresignUploadDto } from './dto/presign.dto';
import { S3UploadService } from './s3-upload.service';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(
    private readonly applicationsService: ApplicationsService,
    private readonly s3UploadService: S3UploadService,
    private readonly n8nIntegrationService: N8nIntegrationService,
    private readonly prisma: PrismaService,
  ) {}

  async presignUpload(userId: string, dto: PresignUploadDto) {
    const application = await this.applicationsService.ensureOwnership(dto.applicationId, userId);

    if (!dto.fileName.toLowerCase().endsWith('.pdf')) {
      throw new BadRequestException('Only PDF files are allowed');
    }

    const key = this.buildResumeKey({
      userId,
      applicationId: application.id,
      originalFileName: dto.fileName,
    });

    return this.s3UploadService.createPresignedUploadUrl({
      key,
      mimeType: dto.mimeType,
    });
  }

  async finalizeUpload(userId: string, dto: FinalizeUploadDto) {
    const application = await this.applicationsService.updateAfterFinalize(dto.applicationId, userId, {
      s3Key: dto.s3Key,
      s3Url: dto.s3Url,
      originalFileName: dto.originalFileName,
      mimeType: dto.mimeType,
      fileSize: dto.fileSize,
    });

    try {
      await this.applicationsService.updateStatus(application.id, ApplicationStatus.PROCESSING);
      await this.prisma.webhookEvent.create({
        data: {
          source: 'system',
          eventType: 'cv-analysis-progress',
          applicationId: application.id,
          signatureValid: true,
          processed: true,
          payload: {
            applicationId: application.id,
            userId,
            stage: 'RECEIVED',
            status: 'processing',
            percent: 10,
            message: 'File uploaded. Analysis workflow started.',
            timestamp: new Date().toISOString(),
          },
        },
      });

      const triggerResult = await this.n8nIntegrationService.triggerAnalysis({
        applicationId: application.id,
        userId,
        cvS3Key: application.s3Key ?? dto.s3Key,
        cvUrl: application.s3Url ?? dto.s3Url,
      });

      const finalStatus =
        triggerResult.mode === 'handled' && triggerResult.finalStatus
          ? triggerResult.finalStatus
          : ApplicationStatus.PROCESSING;

      return {
        applicationId: application.id,
        status: finalStatus,
      };
    } catch (error) {
      this.logger.error('Failed to trigger analysis workflow', error instanceof Error ? error.stack : String(error));
      await this.applicationsService.updateStatus(application.id, ApplicationStatus.FAILED);
      throw new InternalServerErrorException('Failed to trigger analysis workflow');
    }
  }

  private buildResumeKey(params: { userId: string; applicationId: string; originalFileName: string }) {
    const safeFileName = params.originalFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const timestamp = Date.now();
    return `resumes/${params.userId}/${params.applicationId}/${timestamp}-${safeFileName}`;
  }
}
