import { IsString } from 'class-validator';
import configValidator from '../config.validator';

class DbConfigScheme {
  @IsString({
    message: 'DATABASE_URL environment variable has invalid value or does not exist',
  })
  url: string;
}

const config = () => ({
  url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@postgres:5432/amazon_parser?schema=public',
});

export const dbConfig = () => configValidator<DbConfigScheme>(config(), DbConfigScheme);
