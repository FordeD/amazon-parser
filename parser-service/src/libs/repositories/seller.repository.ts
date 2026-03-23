import { Injectable } from '@nestjs/common';
import { PrismaService } from '@libs/prisma/prisma.service';

@Injectable()
export class SellerRepository {
  constructor(private prisma: PrismaService) {}

  async findOrCreate(data: { name: string; amazonUrl?: string }) {
    if (data.amazonUrl) {
      const existing = await this.prisma.seller.findFirst({ where: { amazonUrl: data.amazonUrl } });
      if (existing) return existing;
    }
    const existing = await this.prisma.seller.findFirst({ where: { name: data.name } });
    if (existing) return existing;
    return this.prisma.seller.create({ data });
  }
}
