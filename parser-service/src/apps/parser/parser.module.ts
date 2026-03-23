import { LoggerModule } from '@libs/logger/logger.module';
import { HttpService } from '@libs/parser/http.service';
import { PrismaModule } from '@libs/prisma/prisma.module';
import { RepositoriesModule } from '@libs/repositories/repositories.module';
import { Module } from '@nestjs/common';
import { ParserController } from './parser.controller';
import { ParserService } from './parser.service';

@Module({
  imports: [
    LoggerModule,
    PrismaModule,
    RepositoriesModule,
  ],
  controllers: [ParserController],
  providers: [ParserService, HttpService],
})
export class ParserModule {}
