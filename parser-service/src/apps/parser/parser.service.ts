import { AmazonParser } from '@libs/parser/amazon.parser';
import { HttpService } from '@libs/parser/http.service';
import { PrismaService } from '@libs/prisma/prisma.service';
import { ProductRepository } from '@libs/repositories/product.repository';
import { ReviewRepository } from '@libs/repositories/review.repository';
import { SellerRepository } from '@libs/repositories/seller.repository';
import { ParseJobMessage, ParseJobStatus } from '@libs/types';
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class ParserService {
  private readonly logger = new Logger(ParserService.name);
  private parser = new AmazonParser();
  private readonly BASE_URL = 'https://www.amazon.com';

  constructor(
    private prisma: PrismaService,
    private http: HttpService,
    private productRepo: ProductRepository,
    private reviewRepo: ReviewRepository,
    private sellerRepo: SellerRepository,
  ) {}

  async processParseJob(message: ParseJobMessage) {
    const { jobId, categorySlug, category, subcategory, maxProducts = 50, maxReviewsPerProduct = 10 } = message;

    this.logger.log(`Starting parsing: ${categorySlug} (job: ${jobId})`);

    // Update job status for api
    await this.prisma.parseJob.update({
      where: { id: jobId },
      data: { status: ParseJobStatus.RUNNING, startedAt: new Date() },
    });

    // Get or create category for table links
    const categoryData = await this.prisma.category.upsert({
      where: { slug: categorySlug },
      update: {},
      create: {
        name: categorySlug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
        slug: categorySlug,
        amazonUrl: `${this.BASE_URL}/s?k=${subcategory || ''}&i=${category || ''}`,
      },
    });

    let productsParsed = 0;
    let totalReviewsParsed = 0;
    let currentPage = 0;
    let nextUrl = `${this.BASE_URL}/s?k=${subcategory || ''}&i=${category || ''}`;

    try {
      while (nextUrl && productsParsed < maxProducts) {
        currentPage++;
        this.logger.log(`Parsing category page ${currentPage} (job: ${jobId})`);

        const response = await this.http.get(nextUrl);
        const parsed = this.parser.parseCategoryPage(response.data, nextUrl);

        this.logger.log(`Found ${parsed.products.length} products on page ${currentPage} (job: ${jobId})`);

        for (const product of parsed.products) {
          if (productsParsed >= maxProducts) break;

          try {
            const reviewsCount = await this.parseProductComplete(
              product.url,
              categoryData.id,
              maxReviewsPerProduct,
            );
            productsParsed++;
            totalReviewsParsed += reviewsCount;

            await this.prisma.parseJob.update({
              where: { id: jobId },
              data: { productsParsed, reviewsParsed: totalReviewsParsed },
            });

            this.logger.log(`Progress: ${productsParsed}/${maxProducts} products, ${totalReviewsParsed} reviews (parsed) (job: ${jobId})`);
          } catch (error: any) {
            this.logger.warn(`Failed to parse product ${product.asin}: ${error.message} (job: ${jobId})`);
          }
        }

        nextUrl = parsed.nextPageUrl || '';
      }

      // Commit final status of job
      await this.prisma.parseJob.update({
        where: { id: jobId },
        data: {
          status: ParseJobStatus.COMPLETED,
          completedAt: new Date(),
          productsFound: productsParsed,
          productsParsed,
          reviewsParsed: totalReviewsParsed,
        },
      });

      this.logger.log(`Parsing completed: ${productsParsed} products, ${totalReviewsParsed} reviews (job: ${jobId})`);
    } catch (error: any) {
      // Commit failure status of job
      await this.prisma.parseJob.update({
        where: { id: jobId },
        data: {
          status: ParseJobStatus.FAILED,
          errorMessage: error.message,
          completedAt: new Date(),
        },
      });
      this.logger.error(`Parsing failed: ${error.message} (job: ${jobId})`);
      throw error;
    }
  }

  private async parseProductComplete(productUrl: string, categoryId: string, maxReviews: number): Promise<number> {
    const asinMatch = productUrl.match(/\/dp\/([A-Z0-9]{10})/);
    const asin = asinMatch?.[1];
    if (!asin) throw new Error('Invalid ASIN');

    // Product parsing
    const productResponse = await this.http.get(productUrl);
    const productData = this.parser.parseProductPage(productResponse.data, productUrl);
    if (!productData) throw new Error('Failed to parse product');

    const { product } = await this.productRepo.upsert({
      ...productData,
      categoryId,
    });

    // Seller parsing
    if (productData.sellerUrl) {
      try {
        const sellerResponse = await this.http.get(productData.sellerUrl);
        const sellerData = this.parser.parseSellerPage(sellerResponse.data);
        if (sellerData) {
          const seller = await this.sellerRepo.findOrCreate({
            name: sellerData.name,
            amazonUrl: productData.sellerUrl,
          });
          await this.productRepo.updateSeller(product.asin, seller.id);
        }
      } catch (e) {
        this.logger.debug(`Seller page parse failed for ${asin}`);
      }
    }

    // Reviews parsing
    let reviewsParsed = 0;
    let reviewsPage = 1;
    const reviewsUrl = `${this.BASE_URL}/product-reviews/${asin}`;

    while (reviewsParsed < maxReviews) {
      const pageUrl = reviewsPage === 1 ? reviewsUrl : `${reviewsUrl}?pageNumber=${reviewsPage}`;
      const reviewsResponse = await this.http.get(pageUrl);
      // чтобы этот функционал работал требуется авторизовать пользователя на сайте для бота-парсера
      // const reviews = this.parser.parseReviewsPage(reviewsResponse.data);
      const reviews: any[] = [];

      if (reviews.length === 0) break;

      for (const review of reviews) {
        const result = await this.reviewRepo.upsert({ ...review, productId: product.id });
        if (result.created) reviewsParsed++;
      }

      if (!reviewsResponse.data.includes('class="a-pagination"')) break;
      reviewsPage++;
    }

    const totalReviews = await this.reviewRepo.countByProductId(product.id);
    await this.productRepo.upsert({
      asin: product.asin,
      title: product.title,
      reviewsTotal: totalReviews,
      amazonUrl: product.amazonUrl,
    });

    return reviewsParsed;
  }
}
