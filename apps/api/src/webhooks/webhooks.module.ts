import { Module } from '@nestjs/common';
import { WebhooksController } from './webhooks.controller';
import { N8nWebhookService } from './n8n-webhook.service';
import { ApplicationsModule } from '@/applications/applications.module';
import { UploadsModule } from '@/uploads/uploads.module';
import { AnalysisModule } from '@/analysis/analysis.module';
import { RoadmapModule } from '@/roadmap/roadmap.module';
import { RecommendationsModule } from '@/recommendations/recommendations.module';

@Module({
  imports: [ApplicationsModule, UploadsModule, AnalysisModule, RoadmapModule, RecommendationsModule],
  controllers: [WebhooksController],
  providers: [N8nWebhookService],
  exports: [N8nWebhookService],
})
export class WebhooksModule {}
