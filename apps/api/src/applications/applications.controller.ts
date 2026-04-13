import { Body, Controller, Get, Param, Post, Query, UseGuards, UsePipes } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { JwtAuthGuard } from '@/common/jwt-auth.guard';
import { CurrentUser, type AuthenticatedUser } from '@/common/current-user.decorator';
import { createApplicationSchema, type CreateApplicationDto } from './dto/create-application.dto';
import { ZodValidationPipe } from '@/common/zod-validation.pipe';
import {
  listApplicationsQuerySchema,
  type ListApplicationsQueryDto,
} from './dto/list-applications-query.dto';
import {
  getProgressQuerySchema,
  type GetProgressQueryDto,
} from './dto/get-progress-query.dto';
import { listSkillsQuerySchema, type ListSkillsQueryDto } from './dto/list-skills-query.dto';
import {
  roadmapTopicResourcesQuerySchema,
  type RoadmapTopicResourcesQueryDto,
} from './dto/roadmap-topic-resources-query.dto';
import { RoadmapResourcesService } from '@/roadmap/roadmap-resources.service';

@Controller('applications')
@UseGuards(JwtAuthGuard)
export class ApplicationsController {
  constructor(
    private readonly applicationsService: ApplicationsService,
    private readonly roadmapResourcesService: RoadmapResourcesService,
  ) {}

  @Post()
  @UsePipes(new ZodValidationPipe(createApplicationSchema))
  createApplication(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateApplicationDto) {
    return this.applicationsService.createApplication(user.id, body);
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listApplicationsQuerySchema)) query: ListApplicationsQueryDto,
  ) {
    const hasPagination = query.page !== undefined || query.pageSize !== undefined;
    if (hasPagination) {
      return this.applicationsService.getUserApplicationsPaginated(user.id, {
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 10,
        status: query.status,
        skill: query.skill,
      });
    }

    return this.applicationsService.getUserApplications(user.id, {
      status: query.status,
      skill: query.skill,
    });
  }

  @Get('skills')
  listSkills(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listSkillsQuerySchema)) query: ListSkillsQueryDto,
  ) {
    return this.applicationsService.listSkillNamesForUser(user.id, {
      q: query.q,
      limit: query.limit,
    });
  }

  @Get(':id/roadmap/topics/:topicId/resources')
  async getRoadmapTopicResources(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') applicationId: string,
    @Param('topicId') topicId: string,
    @Query(new ZodValidationPipe(roadmapTopicResourcesQuerySchema)) query: RoadmapTopicResourcesQueryDto,
  ) {
    await this.applicationsService.ensureOwnership(applicationId, user.id);

    return this.roadmapResourcesService.getTopicResourcesForUser({
      userId: user.id,
      applicationId,
      topicId,
      order: query.order,
      maxResults: query.maxResults,
    });
  }

  @Get(':id')
  getById(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.getApplicationSummaryForUser(id, user.id);
  }

  @Get(':id/analysis')
  getAnalysis(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.getApplicationAnalysisForUser(id, user.id);
  }

  @Get(':id/roadmap')
  getRoadmap(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.getApplicationRoadmapForUser(id, user.id);
  }

  @Get(':id/recommendations')
  getRecommendations(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.getApplicationRecommendationsForUser(id, user.id);
  }

  @Get(':id/progress')
  getProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query(new ZodValidationPipe(getProgressQuerySchema)) query: GetProgressQueryDto,
  ) {
    return this.applicationsService.getApplicationProgressForUser(id, user.id, {
      includeEvents: query.includeEvents,
    });
  }
}
