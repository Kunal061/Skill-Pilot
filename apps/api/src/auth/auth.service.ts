import {
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '@/users/users.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    try {
      const existing = await this.usersService.findByEmail(dto.email);
      if (existing) {
        throw new ConflictException('Email already in use');
      }

      const passwordHash = await bcrypt.hash(dto.password, 10);
      const user = await this.usersService.createUser({
        name: dto.name,
        email: dto.email,
        passwordHash,
        targetRole: dto.targetRole,
        experienceLevel: dto.experienceLevel,
      });

      return this.createAuthResponse(user);
    } catch (error) {
      throw this.mapAuthError(error, 'register');
    }
  }

  async login(dto: LoginDto) {
    try {
      const user = await this.usersService.findByEmail(dto.email);
      if (!user) {
        throw new UnauthorizedException('Invalid credentials');
      }

      const valid = await bcrypt.compare(dto.password, user.passwordHash);
      if (!valid) {
        throw new UnauthorizedException('Invalid credentials');
      }

      return this.createAuthResponse(user);
    } catch (error) {
      throw this.mapAuthError(error, 'login');
    }
  }

  private createAuthResponse(user: {
    id: string;
    email: string;
    name: string;
    targetRole?: string | null;
    experienceLevel?: string | null;
  }) {
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        targetRole: user.targetRole,
        experienceLevel: user.experienceLevel,
      },
    };
  }

  private mapAuthError(error: unknown, operation: 'login' | 'register') {
    if (error instanceof HttpException) {
      return error;
    }

    this.logger.error(
      `Unexpected auth failure during ${operation}: ${error instanceof Error ? error.message : String(error)}`,
      error instanceof Error ? error.stack : undefined,
    );

    if (this.isPrismaConnectionError(error)) {
      return new ServiceUnavailableException('Authentication database unavailable');
    }

    return new InternalServerErrorException('Authentication service error');
  }

  private isPrismaConnectionError(error: unknown) {
    if (error instanceof Prisma.PrismaClientInitializationError) {
      return true;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return ['P1000', 'P1001', 'P1002', 'P1008', 'P1017'].includes(error.code);
    }

    return false;
  }
}
