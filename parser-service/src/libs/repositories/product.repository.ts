import { PrismaService } from '@libs/prisma/prisma.service';
import { CreateProductData, UpdateProductData } from '@libs/types';
import { Injectable } from '@nestjs/common';
import { Product } from '@prisma/client';

@Injectable()
export class ProductRepository {
  constructor(private prisma: PrismaService) {}

  async findByAsin(asin: string): Promise<Product | null> {
    return this.prisma.product.findUnique({
      where: { asin },
    });
  }

  async findById(id: string): Promise<Product | null> {
    return this.prisma.product.findUnique({
      where: { id },
    });
  }

  async create(data: CreateProductData): Promise<Product> {
    const discountPercent = data.currentPrice && data.listPrice
      ? Math.round(((data.listPrice - data.currentPrice) / data.listPrice) * 100)
      : undefined;

    // Очищаем данные от лишних полей
    const cleanData = {
      asin: data.asin,
      title: data.title,
      description: data.description,
      brand: data.brand,
      currentPrice: data.currentPrice,
      listPrice: data.listPrice,
      currency: data.currency || 'USD',
      discountPercent,
      avgRating: data.avgRating,
      ratingsTotal: data.ratingsTotal || 0,
      reviewsTotal: data.reviewsTotal || 0,
      inStock: data.inStock,
      availability: data.availability,
      mainImage: data.mainImage,
      images: data.images || [],
      features: data.features || [],
      specifications: data.specifications || {},
      amazonUrl: data.amazonUrl,
      categoryId: data.categoryId,
      sellerId: data.sellerId,
    };

    return this.prisma.product.create({
      data: cleanData,
    });
  }

  async update(asin: string, data: UpdateProductData): Promise<Product> {
    return this.prisma.product.update({
      where: { asin },
      data: {
        ...data,
        lastParsedAt: new Date(),
      },
    });
  }

  async upsert(data: CreateProductData): Promise<{ product: Product; created: boolean }> {
    const existing = await this.findByAsin(data.asin);

    if (existing) {
      // Для обновления используем только поля из UpdateProductData
      const updateData: UpdateProductData = {
        title: data.title,
        description: data.description,
        currentPrice: data.currentPrice,
        listPrice: data.listPrice,
        avgRating: data.avgRating,
        ratingsTotal: data.ratingsTotal,
        reviewsTotal: data.reviewsTotal,
        inStock: data.inStock,
        availability: data.availability,
        mainImage: data.mainImage,
        images: data.images,
        features: data.features,
      };
      const updated = await this.update(data.asin, updateData);
      return { product: updated, created: false };
    }

    const product = await this.create(data);
    return { product, created: true };
  }

  async findStaleProducts(daysOld = 7, limit = 100): Promise<Product[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    return this.prisma.product.findMany({
      where: {
        lastParsedAt: { lt: cutoffDate },
      },
      take: limit,
      orderBy: { lastParsedAt: 'asc' },
    });
  }

  async count(): Promise<number> {
    return this.prisma.product.count();
  }

  async updateLastParsedAt(asin: string): Promise<Product> {
    return this.prisma.product.update({
      where: { asin },
      data: { lastParsedAt: new Date() },
    });
  }

  async updateSeller(asin: string, sellerId: string): Promise<Product> {
    return this.prisma.product.update({
      where: { asin },
      data: { sellerId },
    });
  }
}
