import { IsString } from 'class-validator';
import configValidator from '../config.validator';

class RabbitConfigScheme {
  @IsString({
    message: 'RABBITMQ_URL environment variable has invalid value or does not exist',
  })
  host: string;

  @IsString({
    message: 'RABBITMQ_QUEUE environment variable has invalid value or does not exist',
  })
  queue: string;
}

const config = () => ({
  host: process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672',
  queue: process.env.RABBITMQ_QUEUE || 'amazon_parse_jobs',
});

export const rabbitConfig = () => configValidator<RabbitConfigScheme>(config(), RabbitConfigScheme);
