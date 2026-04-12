import { Module } from '@nestjs/common';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';
import { S3UploadService } from './s3-upload.service';
import { ApplicationsModule } from '@/applications/applications.module';
import { IntegrationsModule } from '@/integrations/integrations.module';

@Module({
  imports: [ApplicationsModule, IntegrationsModule],
  controllers: [UploadsController],
  providers: [UploadsService, S3UploadService],
  exports: [S3UploadService],
})
export class UploadsModule {}
