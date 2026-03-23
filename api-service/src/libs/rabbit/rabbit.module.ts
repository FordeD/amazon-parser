import { rabbitConfig } from '@libs/config/src';
import { Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { RabbitService } from './rabbit.service';

@Global()
@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'RABBIT_SERVICE',
        transport: Transport.RMQ,
        options: {
          urls: [rabbitConfig().host],
          queue: rabbitConfig().queue,
          queueOptions: {
            durable: true,
            arguments: {
              'x-message-ttl': 3600000,
            },
          },
        },
      },
    ]),
  ],
  providers: [RabbitService],
  exports: [RabbitService],
})
export class RabbitModule {}
