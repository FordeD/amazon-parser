import { IsOptional, IsString } from 'class-validator';
import configValidator from '../config.validator';

class AppConfigScheme {
  @IsString({
    message: 'NODE_ENV environment variable has invalid value or does not exist',
  })
  @IsOptional()
  env: string;

  @IsString({
    message: 'PORT environment variable has invalid value or does not exist',
  })
  @IsOptional()
  port: string;

  @IsString({
    message: 'LOG_LEVEL environment variable has invalid value or does not exist',
  })
  @IsOptional()
  logLevel: string;

  @IsString()
  serviceName: string;
}

const config = () => ({
  env: process.env.NODE_ENV || 'development',
  port: process.env.PORT || '3000',
  logLevel: process.env.LOG_LEVEL || 'info',
  serviceName: process.env.SERVICE_NAME || 'api-service',
});

export const appConfig = () => configValidator<AppConfigScheme>(config(), AppConfigScheme);
