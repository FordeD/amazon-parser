import { Injectable } from '@nestjs/common';
import { PrismaService } from '@libs/prisma/prisma.service';

@Injectable()
export class ReviewRepository {
  constructor(private prisma: PrismaService) {}

  async upsert(data: any) {
    const existing = await this.prisma.review.findUnique({
      where: { reviewId_productId: { reviewId: data.reviewId, productId: data.productId } },
    });
    if (existing) return { review: existing, created: false };
    const review = await this.prisma.review.create({ data });
    return { review, created: true };
  }

  async countByProductId(productId: string) {
    return this.prisma.review.count({ where: { productId } });
  }
}
