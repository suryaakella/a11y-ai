import { z } from 'zod';

const configSchema = z.object({
  PORT: z.string().default('3000').transform(Number),
  PSI_API_KEY: z.string().optional(),
  GOOGLE_AI_API_KEY: z.string().optional(),
  LLM_ENABLE: z.string().default('true').transform(val => val === 'true'),
  PDF_ENABLE: z.string().default('false').transform(val => val === 'true'),
  REPORT_BASE_DIR: z.string().default('./reports'),
  NODE_ENV: z.string().default('development'),
});

export const config = configSchema.parse(process.env);

export const isProduction = config.NODE_ENV === 'production';
export const isDevelopment = config.NODE_ENV === 'development';
