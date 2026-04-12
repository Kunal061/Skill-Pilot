import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    targetRole?: string;
    experienceLevel?: string;
  }) {
    return this.prisma.user.create({
      data,
    });
  }
}
