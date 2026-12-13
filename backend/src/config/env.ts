import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Resolve backend/.env from both src/ (ts-node-dev) and dist/ (compiled).
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://reachinbox:reachinbox@localhost:5432/reachinbox'),
  REDIS_HOST: z.string().min(1).default('localhost'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  ELASTICSEARCH_URL: z.string().url().default('http://localhost:9200'),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  MIN_DELAY_BETWEEN_EMAILS_MS: z.coerce.number().int().nonnegative().default(2000),
  MAX_EMAILS_PER_HOUR_PER_SENDER: z.coerce.number().int().positive().default(100),
  // Required: a default secret would be unsafe to ship.
  SESSION_SECRET: z.string().min(1),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
});

export type Env = z.infer<typeof envSchema>;

function formatEnvError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const name = issue.path.length > 0 ? issue.path.join('.') : 'env';
      return `  - ${name}: ${issue.message}`;
    })
    .join('\n');
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:\n' + formatEnvError(parsed.error));
  process.exit(1);
}

export const env: Env = parsed.data;
