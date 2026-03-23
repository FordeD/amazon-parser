import { ParseJobsModule } from '@libs/domain/parse-jobs/parse-jobs.module';
import { Module } from '@nestjs/common';
import { ParseController } from './parser/parse.controller';
import { ParseService } from './parser/parse.service';

@Module({
  imports: [ParseJobsModule],
  controllers: [ParseController],
  providers: [ParseService],
})
export class ApiModule {}
