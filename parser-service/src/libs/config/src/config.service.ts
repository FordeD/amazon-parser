import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private configService: NestConfigService) {}

  // App config
  getEnv(): string {
    return this.configService.get<string>('NODE_ENV') || 'development';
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

  // Parser config
  getParserDelayMin(): number {
    return parseInt(this.configService.get<string>('PARSER_DELAY_MIN') || '5000', 10);
  }

  getParserDelayMax(): number {
    return parseInt(this.configService.get<string>('PARSER_DELAY_MAX') || '10000', 10);
  }

  getParserTimeout(): number {
    return parseInt(this.configService.get<string>('PARSER_TIMEOUT') || '60000', 10);
  }

  // Proxy config
  getProxyList(): string[] {
    const proxyList = this.configService.get<string>('PROXY_LIST');
    if (!proxyList) return [];

    try {
      // Try to parse as JSON array first
      const parsed = JSON.parse(proxyList);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      // Fallback to comma-separated string
      return proxyList.split(',').map(p => p.trim()).filter(p => p);
    }
  }

  getProxyTimeout(): number {
    return parseInt(this.configService.get<string>('PROXY_TIMEOUT') || '10000', 10);
  }

  getPlaywrightChromiumExecutablePath(): string {
    return this.configService.get<string>('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH') || '/usr/bin/chromium';
  }
}
