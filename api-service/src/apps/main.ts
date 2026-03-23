import { ConfigService } from '@libs/config/src';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = app.get(Logger);

  const port = config.getPort();
  await app.listen(port);
  logger.log(`API Service started on port ${port}`);
}

bootstrap();
