import { PrismaService } from '@libs/prisma/prisma.service';
import { CreateCategoryDto } from '@libs/types';
import { Injectable } from '@nestjs/common';

@Injectable()
export class CategoryRepository {
  constructor(private prisma: PrismaService) {}

  async upsert(data: CreateCategoryDto) {
    return this.prisma.category.upsert({
      where: { slug: data.slug },
      update: {},
      create: {
        name: data.name,
        slug: data.slug,
        amazonUrl: data.amazonUrl || '',
      },
    });
  }

  async findBySlug(slug: string) {
    return this.prisma.category.findUnique({ where: { slug } });
  }

  async findById(id: string) {
    return this.prisma.category.findUnique({ where: { id } });
  }
}
