import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DatabaseModule } from './database/database.module';
import { ApplicationsModule } from './applications/applications.module';
import { UploadsModule } from './uploads/uploads.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { AnalysisModule } from './analysis/analysis.module';
import { RoadmapModule } from './roadmap/roadmap.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env', '../../.env'],
      validate: validateEnv,
    }),
    DatabaseModule,
    UsersModule,
    AuthModule,
    ApplicationsModule,
    UploadsModule,
    IntegrationsModule,
    WebhooksModule,
    AnalysisModule,
    RoadmapModule,
    RecommendationsModule,
    HealthModule,
  ],
})
export class AppModule {}
