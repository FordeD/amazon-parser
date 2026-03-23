import { Module } from '@nestjs/common';
import { CategoryService } from './category.service';
import { RepositoriesModule } from '@libs/repositories/repositories.module';

@Module({
  imports: [RepositoriesModule],
  providers: [CategoryService],
  exports: [CategoryService],
})
export class CategoryModule {}
