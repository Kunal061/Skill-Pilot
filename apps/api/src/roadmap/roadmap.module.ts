import { Module } from '@nestjs/common';
import { RoadmapService } from './roadmap.service';
import { RoadmapResourcesService } from './roadmap-resources.service';

@Module({
  providers: [RoadmapService, RoadmapResourcesService],
  exports: [RoadmapService, RoadmapResourcesService],
})
export class RoadmapModule {}
