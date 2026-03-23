import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private configService: NestConfigService) {}

  // App config
  getEnv(): string {
    return this.configService.get<string>('NODE_ENV') || 'development';
  }

  getPort(): number {
    return parseInt(this.configService.get<string>('PORT') || '3000', 10);
  }

  getLogLevel(): string {
    return this.configService.get<string>('LOG_LEVEL') || 'info';
  }

  // Database config
  getDatabaseUrl(): string {
    return this.configService.get<string>('DATABASE_URL') || '';
  }

  // RabbitMQ config
  getRabbitUrl(): string {
    return this.configService.get<string>('RABBITMQ_URL') || 'amqp://guest:guest@localhost:5672';
  }

  getRabbitQueue(): string {
    return this.configService.get<string>('RABBITMQ_QUEUE') || 'amazon_parse_jobs';
  }
}
