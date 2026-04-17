import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';

export interface UserProfileRecord {
  id: string;
  email: string;
  name: string;
  targetRole: string | null;
  experienceLevel: string | null;
}

export interface UserAuthRecord extends UserProfileRecord {
  passwordHash: string;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<UserProfileRecord | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          name: true,
          targetRole: true,
          experienceLevel: true,
        },
      });

      if (!user) {
        return null;
      }

      return user;
    } catch (error) {
      if (!this.isMissingColumnError(error)) {
        throw error;
      }

      this.logger.warn('User profile columns missing in DB schema, falling back to minimal user projection');
      const fallback = await this.prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          name: true,
        },
      });

      if (!fallback) {
        return null;
      }

      return {
        ...fallback,
        targetRole: null,
        experienceLevel: null,
      };
    }
  }

  async findByEmail(email: string): Promise<UserAuthRecord | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          name: true,
          passwordHash: true,
          targetRole: true,
          experienceLevel: true,
        },
      });

      if (!user) {
        return null;
      }

      return user;
    } catch (error) {
      if (!this.isMissingColumnError(error)) {
        throw error;
      }

      this.logger.warn('Optional user profile columns missing in DB schema, falling back to auth-safe projection');
      const fallback = await this.prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          name: true,
          passwordHash: true,
        },
      });

      if (!fallback) {
        return null;
      }

      return {
        ...fallback,
        targetRole: null,
        experienceLevel: null,
      };
    }
  }

  async createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    targetRole?: string;
    experienceLevel?: string;
  }): Promise<UserProfileRecord> {
    try {
      return await this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          targetRole: this.normalizeOptional(data.targetRole),
          experienceLevel: this.normalizeOptional(data.experienceLevel),
        },
        select: {
          id: true,
          email: true,
          name: true,
          targetRole: true,
          experienceLevel: true,
        },
      });
    } catch (error) {
      if (!this.isMissingColumnError(error)) {
        throw error;
      }

      this.logger.warn('Optional user profile columns missing in DB schema, creating user with minimal fields');
      const fallback = await this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
        },
        select: {
          id: true,
          email: true,
          name: true,
        },
      });

      return {
        ...fallback,
        targetRole: null,
        experienceLevel: null,
      };
    }
  }

  private normalizeOptional(value?: string) {
    if (!value) {
      return undefined;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private isMissingColumnError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2022';
  }
}
