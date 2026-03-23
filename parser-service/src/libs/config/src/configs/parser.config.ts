import { IsArray, IsInt, IsString, Min } from 'class-validator';
import configValidator from '../config.validator';

class ParserConfigScheme {
  @IsInt({
    message: 'PARSER_DELAY_MIN environment variable has invalid value or does not exist',
  })
  @Min(0)
  delayMin: number;

  @IsInt({
    message: 'PARSER_DELAY_MAX environment variable has invalid value or does not exist',
  })
  @Min(0)
  delayMax: number;

  @IsInt({
    message: 'PARSER_TIMEOUT environment variable has invalid value or does not exist',
  })
  @Min(0)
  timeout: number;

  @IsString({
    message:
      'PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH environment variable has invalid value or does not exist',
  })
  playwrightChromiumExecutablePath: string;

  @IsArray({
    message: 'PROXY_LIST environment variable has invalid value or does not exist',
  })
  proxyList: string[];

  @IsInt({
    message: 'PROXY_TIMEOUT environment variable has invalid value or does not exist',
  })
  @Min(0)
  proxyTimeout: number;
}

const config = () => {
  const proxyListRaw = process.env.PROXY_LIST || '[]';
  let proxyList: string[] = [];
  
  try {
    // Try to parse as JSON array first
    const parsed = JSON.parse(proxyListRaw);
    proxyList = Array.isArray(parsed) ? parsed : [];
  } catch {
    // Fallback to comma-separated string
    proxyList = proxyListRaw.split(',').map(v => v.trim()).filter(v => !!v && v !== '[]');
  }

  return {
    delayMin: parseInt(process.env.PARSER_DELAY_MIN || '3000', 10),
    delayMax: parseInt(process.env.PARSER_DELAY_MAX || '8000', 10),
    timeout: parseInt(process.env.PARSER_TIMEOUT || '30000', 10),
    playwrightChromiumExecutablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/chromium',
    proxyList,
    proxyTimeout: parseInt(process.env.PROXY_TIMEOUT || '10000', 10),
  };
};

export const parserConfig = () => configValidator<ParserConfigScheme>(config(), ParserConfigScheme);
