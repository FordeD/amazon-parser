import { ConfigService } from '@libs/config/src';
import { LoggerModule } from '@libs/logger/logger.module';
import { PrismaModule } from '@libs/prisma/prisma.module';
import { RabbitModule } from '@libs/rabbit/rabbit.module';
import { RepositoriesModule } from '@libs/repositories/repositories.module';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApiModule } from './api/api.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '/app/.env',
      expandVariables: true,
    }),
    LoggerModule,
    PrismaModule,
    RabbitModule,
    RepositoriesModule,
    ApiModule,
  ],
  providers: [
    {
      provide: Logger,
      useValue: new Logger('AppModule'),
    },
    ConfigService,
  ],
})
export class AppModule {}
