import { PrismaService } from '@libs/prisma/prisma.service';
import { CreateParseJobDto, ParseJobStatus } from '@libs/types';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ParseJobRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateParseJobDto) {
    return this.prisma.parseJob.create({
      data: {
        name: data.name,
        categoryId: data.categoryId,
        status: ParseJobStatus.PENDING,
        config: data.config,
      },
    });
  }

  async findById(id: string) {
    return this.prisma.parseJob.findUnique({
      where: { id },
      include: {
        category: true,
      },
    });
  }

  async findMany(limit = 50) {
    return this.prisma.parseJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { category: true },
    });
  }

  async updateStatus(id: string, status: ParseJobStatus) {
    return this.prisma.parseJob.update({
      where: { id },
      data: { status },
    });
  }
}
