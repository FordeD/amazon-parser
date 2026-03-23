import { Module, Global } from '@nestjs/common';
import { PrismaModule } from '@libs/prisma/prisma.module';
import { ProductRepository } from './product.repository';
import { ReviewRepository } from './review.repository';
import { SellerRepository } from './seller.repository';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [ProductRepository, ReviewRepository, SellerRepository],
  exports: [ProductRepository, ReviewRepository, SellerRepository],
})
export class RepositoriesModule {}
