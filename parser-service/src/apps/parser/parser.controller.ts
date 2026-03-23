import { ParseJobMessage } from '@libs/types';
import { Controller, Logger, OnModuleInit } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { rabbitConfig } from '../../libs/config/src';
import { ParserService } from './parser.service';

@Controller('parser')
export class ParserController implements OnModuleInit {
  private readonly logger = new Logger(ParserController.name);

  constructor(
    private parser: ParserService,
  ) {}

  async onModuleInit() {
    this.logger.log(`Configured queue: ${rabbitConfig().queue}`);
    this.logger.log('Parser Controller started, waiting for messages');
  }

  @MessagePattern('amazon_parse_jobs')
  async handleParseJob(@Payload() message: ParseJobMessage) {
    this.logger.log(`Received parse job: ${message.jobId}`);
    
    try {
      await this.parser.processParseJob(message);
      this.logger.log(`Completed parse job: ${message.jobId}`);
      return { success: true, jobId: message.jobId };
    } catch (error: any) {
      this.logger.error(`Failed to process job ${message.jobId}: ${error.message}`);
      throw error;
    }
  }
}
