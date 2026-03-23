import { ParseJobsService } from '@libs/domain/parse-jobs/parse-jobs.service';
import { ParseJobDto } from '@libs/types';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ParseService {
  constructor(private parseJobsService: ParseJobsService) {}

  async createParseJob(dto: ParseJobDto) {
    return this.parseJobsService.createParseJob(dto);
  }

  async getJobStatus(jobId: string) {
    return this.parseJobsService.getJobStatus(jobId);
  }

  async getAllJobs() {
    return this.parseJobsService.getAllJobs();
  }
}
