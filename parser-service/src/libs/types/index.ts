export interface ParseJobMessage {
  jobId: string;
  categorySlug: string;
  category: string;
  subcategory: string;
  maxProducts: number;
  maxReviewsPerProduct: number;
  createdAt: string;
}

export interface ParsedProduct {
  asin: string;
  title: string;
  description?: string;
  brand?: string;
  sellerUrl?: string;
  currentPrice?: number;
  currency?: string;
  avgRating?: number;
  reviewsTotal?: number;
  inStock?: boolean;
  mainImage?: string;
  features: string[];
  specifications: Record<string, string>;
  amazonUrl: string;
}

export interface ParsedSeller {
  name: string;
  url: string;
}

export interface ParsedReview {
  reviewId: string;
  body?: string;
  rating: number;
  authorName?: string;
  authorId?: string;
  verified?: boolean;
  reviewDate?: Date;
  helpfulVotes?: number;
  images?: string[];
  videos?: string[];
  variant?: string;
}

export interface ParsedCategoryPage {
  products: { asin: string; url: string }[];
  nextPageUrl?: string;
}

export interface CreateProductData {
  asin: string;
  title: string;
  description?: string;
  brand?: string;
  currentPrice?: number;
  listPrice?: number;
  currency?: string;
  avgRating?: number;
  ratingsTotal?: number;
  reviewsTotal?: number;
  inStock?: boolean;
  availability?: string;
  mainImage?: string;
  images?: string[];
  features?: string[];
  specifications?: Record<string, any>;
  amazonUrl: string;
  categoryId?: string;
  sellerId?: string;
}

export interface UpdateProductData {
  title?: string;
  description?: string;
  currentPrice?: number;
  listPrice?: number;
  avgRating?: number;
  ratingsTotal?: number;
  reviewsTotal?: number;
  inStock?: boolean;
  availability?: string;
  mainImage?: string;
  images?: string[];
  features?: string[];
  lastParsedAt?: Date;
}

export interface ParserConfig {
  delayMin: number;
  delayMax: number;
  timeout: number;
  playwrightChromiumExecutablePath: string;
  proxyList: string[];
  proxyTimeout: number;
}

export enum ParseJobStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}
