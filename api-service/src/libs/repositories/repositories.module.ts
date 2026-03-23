import { Module, Global } from '@nestjs/common';
import { PrismaModule } from '@libs/prisma/prisma.module';
import { CategoryRepository } from './category.repository';
import { ParseJobRepository } from './parse-job.repository';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [CategoryRepository, ParseJobRepository],
  exports: [CategoryRepository, ParseJobRepository],
})
export class RepositoriesModule {}
