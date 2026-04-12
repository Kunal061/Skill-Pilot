import { BadRequestException, Body, Controller, Post, UseGuards, UsePipes } from '@nestjs/common';
import { z } from 'zod';
import { JwtAuthGuard } from '@/common/jwt-auth.guard';
import { CurrentUser, type AuthenticatedUser } from '@/common/current-user.decorator';
import { ZodValidationPipe } from '@/common/zod-validation.pipe';
import { ApplicationsService } from '@/applications/applications.service';
import { N8nIntegrationService } from './n8n-integration.service';

const triggerSchema = z.object({
  applicationId: z.string().min(1),
});

type TriggerDto = z.infer<typeof triggerSchema>;

@Controller('integrations/n8n')
@UseGuards(JwtAuthGuard)
export class IntegrationsController {
  constructor(
    private readonly applicationsService: ApplicationsService,
    private readonly n8nIntegrationService: N8nIntegrationService,
  ) {}

  @Post('trigger-analysis')
  @UsePipes(new ZodValidationPipe(triggerSchema))
  async triggerAnalysis(@CurrentUser() user: AuthenticatedUser, @Body() body: TriggerDto) {
    const application = await this.applicationsService.ensureOwnership(body.applicationId, user.id);

    if (!application.s3Key || !application.s3Url) {
      throw new BadRequestException('Application does not have upload metadata yet');
    }

    await this.n8nIntegrationService.triggerAnalysis({
      applicationId: application.id,
      userId: user.id,
      cvS3Key: application.s3Key,
      cvUrl: application.s3Url,
    });

    return {
      queued: true,
    };
  }
}
