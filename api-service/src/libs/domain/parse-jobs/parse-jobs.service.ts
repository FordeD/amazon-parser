import { CategoryService } from '@libs/domain/categories/category.service';
import { RabbitService } from '@libs/rabbit/rabbit.service';
import { ParseJobRepository } from '@libs/repositories/parse-job.repository';
import { ParseJobDto, ParseJobMessage } from '@libs/types';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ParseJobsService {
  private readonly BASE_URL = 'https://www.amazon.com';

  constructor(
    private parseJobRepo: ParseJobRepository,
    private rabbit: RabbitService,
    private categoryService: CategoryService,
  ) {}

  async createParseJob(dto: ParseJobDto): Promise<{
    jobId: string;
    categorySlug: string;
    status: string;
    maxProducts: number;
    maxReviewsPerProduct: number;
  }> {
    const category = await this.categoryService.findOrCreate({
      name: dto.category?.toUpperCase() || '',
      slug: `${dto.category}-${dto.subcategory}`,
      amazonUrl: `${this.BASE_URL}/s?k=${dto.subcategory || ''}&i=${dto.category || ''}`,
    });

    const job = await this.parseJobRepo.create({
      name: `Parse ${dto.category}-${dto.subcategory}`,
      categoryId: category.id,
      config: {
        maxProducts: dto.maxProducts,
        maxReviewsPerProduct: dto.maxReviewsPerProduct,
      },
    });

    // Publish to rabbit
    const message: ParseJobMessage = {
      jobId: job.id,
      categorySlug: `${dto.category}-${dto.subcategory}`,
      category: dto.category,
      subcategory: dto.subcategory,
      maxProducts: dto.maxProducts,
      maxReviewsPerProduct: dto.maxReviewsPerProduct,
      createdAt: new Date().toISOString(),
    };
    await this.rabbit.publishParseJob(message);

    // Return data for api request
    return {
      jobId: job.id,
      categorySlug: `${dto.category}-${dto.subcategory}`,
      status: job.status,
      maxProducts: dto.maxProducts,
      maxReviewsPerProduct: dto.maxReviewsPerProduct,
    };
  }

  async getJobStatus(jobId: string) {
    return this.parseJobRepo.findById(jobId);
  }

  async getAllJobs(limit = 50) {
    return this.parseJobRepo.findMany(limit);
  }
}
