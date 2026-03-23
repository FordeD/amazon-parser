import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

export default <T extends object>(config: Record<string, unknown>, dto: ClassConstructor<T>) => {
  const configInstance = plainToInstance(dto, config, { enableImplicitConversion: true });

  const errors = validateSync(configInstance, { skipMissingProperties: false });

  if (errors.length > 0) {
    const errorString = errors.map(({ constraints }) => Object.values(constraints ?? {}).join('\n')).join('\n\n');
    // eslint-disable-next-line no-console
    console.log(errorString);
    process.exit(1);
  }

  return configInstance;
};
