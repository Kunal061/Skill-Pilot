import { Module } from '@nestjs/common';
import { ApplicationsModule } from '@/applications/applications.module';
import { IntegrationsController } from './integrations.controller';
import { N8nIntegrationService } from './n8n-integration.service';

@Module({
  imports: [ApplicationsModule],
  controllers: [IntegrationsController],
  providers: [N8nIntegrationService],
  exports: [N8nIntegrationService],
})
export class IntegrationsModule {}
