import { ConfigService } from '@libs/config/src';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = app.get(Logger);

  // Connect to RabbitMQ as a microservice consumer
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [config.getRabbitUrl()],
      queue: config.getRabbitQueue(),
      noAck: false,
      queueOptions: {
        durable: true,
        arguments: {
          'x-message-ttl': 3600000,
        },
      },
    },
  });

  await app.startAllMicroservices();

  logger.log(`Parser Service started, consuming messages from RabbitMQ queue: ${config.getRabbitQueue()}`);
}

bootstrap();
