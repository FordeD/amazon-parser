import { CategoryModule } from '@libs/domain/categories/category.module';
import { RepositoriesModule } from '@libs/repositories/repositories.module';
import { Module } from '@nestjs/common';
import { ParseJobsService } from './parse-jobs.service';

@Module({
  imports: [
    RepositoriesModule,
    CategoryModule,
  ],
  providers: [ParseJobsService],
  exports: [ParseJobsService],
})
export class ParseJobsModule {}
