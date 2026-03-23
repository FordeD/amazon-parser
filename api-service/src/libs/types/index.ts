export interface ParseJobMessage {
  jobId: string;
  categorySlug: string;
  category: string;
  subcategory: string;
  maxProducts: number;
  maxReviewsPerProduct: number;
  createdAt: string;
}

export interface CreateParseJobDto {
  name: string;
  categoryId: string;
  config?: {
    maxProducts?: number;
    maxReviewsPerProduct?: number;
  };
}

export interface ParseJobResult {
  jobId: string;
  categorySlug: string;
  status: string;
  maxProducts: number;
  maxReviewsPerProduct: number;
}

export interface ParseJobDto {
  category: string;
  subcategory: string;
  maxProducts: number;
  maxReviewsPerProduct: number;
}

export interface CreateCategoryDto {
  name: string;
  slug: string;
  amazonUrl?: string;
  parentId?: string;
}

export interface ParseCategoryDto {
  maxProducts?: number;
  maxReviewsPerProduct?: number;
}

export interface RabbitMQConfig {
  host: string;
  queue: string;
}
