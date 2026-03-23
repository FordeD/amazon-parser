import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { lastValueFrom } from 'rxjs';

export interface ParseJobMessage {
  jobId: string;
  categorySlug: string;
  category: string;
  subcategory: string;
  maxProducts: number;
  maxReviewsPerProduct: number;
  createdAt: string;
}

@Injectable()
export class RabbitService implements OnModuleDestroy {
  private readonly logger = new Logger(RabbitService.name);

  constructor(
    @Inject('RABBIT_SERVICE') private readonly client: ClientProxy,
  ) {}

  async publishParseJob(message: ParseJobMessage): Promise<boolean> {
    try {
      await lastValueFrom(this.client.emit('amazon_parse_jobs', message));
      return true;
    } catch (error) {
      this.logger.error('Failed to publish message', error);
      return false;
    }
  }

  async onModuleDestroy() {
    await this.client.close();
  }
}
