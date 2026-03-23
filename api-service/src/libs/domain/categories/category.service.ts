import { CategoryRepository } from '@libs/repositories/category.repository';
import { CreateCategoryDto } from '@libs/types';
import { Injectable } from '@nestjs/common';

@Injectable()
export class CategoryService {
  constructor(private categoryRepo: CategoryRepository) {}

  async findOrCreate(data: CreateCategoryDto) {
    const existing = await this.categoryRepo.findBySlug(data.slug);
    if (existing) return existing;

    return this.categoryRepo.upsert(data);
  }

  async findById(id: string) {
    return this.categoryRepo.findById(id);
  }
}
