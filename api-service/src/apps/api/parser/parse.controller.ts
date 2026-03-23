import { ParseCategoryDto } from '@libs/types';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ParseService } from './parse.service';

@Controller('api')
export class ParseController {
  constructor(private parseService: ParseService) {}

  @Post('parse/category/:category/:subcategory')
  async parseCategory(
    @Param('category') category: string,
    @Param('subcategory') subcategory: string,
    @Body() body?: ParseCategoryDto,
  ) {
    const result = await this.parseService.createParseJob({
      category,
      subcategory,
      maxProducts: body?.maxProducts || 50,
      maxReviewsPerProduct: body?.maxReviewsPerProduct || 10,
    });

    return {
      success: true,
      message: `Parse job created for ${category}/${subcategory}`,
      data: result,
    };
  }

  @Get('jobs/:jobId')
  async getJobStatus(@Param('jobId') jobId: string) {
    const job = await this.parseService.getJobStatus(jobId);

    if (!job) {
      return { success: false, message: 'Job not found' };
    }

    return {
      success: true,
      data: job,
    };
  }

  @Get('jobs')
  async getAllJobs() {
    const jobs = await this.parseService.getAllJobs();
    return {
      success: true,
      data: jobs,
    };
  }
}
