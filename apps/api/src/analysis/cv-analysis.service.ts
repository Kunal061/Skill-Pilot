import { Injectable } from '@nestjs/common';
import { CvAnalysisPayload } from '@skillpilot/shared-types';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class CvAnalysisService {
  constructor(private readonly prisma: PrismaService) {}

  private toNullableJsonValue(value: unknown) {
    if (value === null || value === undefined) {
      return Prisma.DbNull;
    }
    return value as Prisma.InputJsonValue;
  }

  async upsertFromN8n(
    applicationId: string,
    payload: CvAnalysisPayload,
    rawJsonS3Key?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db: Prisma.TransactionClient | PrismaClient = tx ?? this.prisma;

    const analysis = await db.cvAnalysis.upsert({
      where: { applicationId },
      update: {
        summary: payload.summary,
        cvScore: payload.cvScore,
        atsScore: payload.atsScore,
        roleMatchScore: payload.roleMatchScore,
        rawJsonS3Key,
        strongAreas: this.toNullableJsonValue(payload.strongAreas),
        weakAreas: this.toNullableJsonValue(payload.weakAreas),
        resumeFeedback: this.toNullableJsonValue(payload.resumeFeedback),
      },
      create: {
        applicationId,
        summary: payload.summary,
        cvScore: payload.cvScore,
        atsScore: payload.atsScore,
        roleMatchScore: payload.roleMatchScore,
        rawJsonS3Key,
        strongAreas: this.toNullableJsonValue(payload.strongAreas),
        weakAreas: this.toNullableJsonValue(payload.weakAreas),
        resumeFeedback: this.toNullableJsonValue(payload.resumeFeedback),
      },
    });

    await db.extractedSkill.deleteMany({ where: { analysisId: analysis.id } });
    await db.skillGap.deleteMany({ where: { analysisId: analysis.id } });

    if (payload.extractedSkills.length > 0) {
      await db.extractedSkill.createMany({
        data: payload.extractedSkills.map((skill) => ({
          analysisId: analysis.id,
          name: skill.name,
          category: skill.category ?? undefined,
          level: skill.level ?? undefined,
          confidence: skill.confidence ?? undefined,
        })),
      });
    }

    if (payload.skillGaps.length > 0) {
      await db.skillGap.createMany({
        data: payload.skillGaps.map((gap) => ({
          analysisId: analysis.id,
          name: gap.name,
          category: gap.category ?? undefined,
          importance: gap.importance ?? undefined,
          currentLevel: gap.currentLevel ?? undefined,
          targetLevel: gap.targetLevel ?? undefined,
          gapScore: gap.gapScore ?? undefined,
          recommended: gap.recommended ?? false,
        })),
      });
    }

    return analysis;
  }
}
