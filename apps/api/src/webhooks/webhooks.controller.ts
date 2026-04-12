import { Body, Controller, Headers, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { N8nWebhookService } from './n8n-webhook.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly n8nWebhookService: N8nWebhookService) {}

  @Post('n8n/cv-analysis-completed')
  async cvAnalysisCompleted(
    @Req() req: Request,
    @Body() body: unknown,
    @Headers('x-n8n-signature') signature?: string,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body);

    const result = await this.n8nWebhookService.handleCvAnalysisCompleted({
      rawBody,
      payload: body,
      signature,
    });

    return {
      received: true,
      ...result,
    };
  }

  @Post('n8n/cv-analysis-progress')
  async cvAnalysisProgress(
    @Req() req: Request,
    @Body() body: unknown,
    @Headers('x-n8n-signature') signature?: string,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body);

    const result = await this.n8nWebhookService.handleCvAnalysisProgress({
      rawBody,
      payload: body,
      signature,
    });

    return {
      received: true,
      ...result,
    };
  }
}
