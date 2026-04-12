import { Module } from '@nestjs/common';
import { CvAnalysisService } from './cv-analysis.service';

@Module({
  providers: [CvAnalysisService],
  exports: [CvAnalysisService],
})
export class AnalysisModule {}
