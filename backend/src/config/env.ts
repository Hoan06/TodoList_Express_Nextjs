import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .refine(
      (value) => /^postgres(ql)?:\/\//.test(value),
      "DATABASE_URL must be a postgres:// or postgresql:// URL",
    ),
  REDIS_URL: z
    .string()
    .refine(
      (value) => /^rediss?:\/\//.test(value),
      "REDIS_URL must be a redis:// or rediss:// URL",
    ),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z
    .string()
    .refine(
      (value) => /^https?:\/\//.test(value),
      "BETTER_AUTH_URL must be an http:// or https:// URL",
    ),
  FRONTEND_URL: z
    .string()
    .refine(
      (value) => /^https?:\/\//.test(value),
      "FRONTEND_URL must be an http:// or https:// URL",
    ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => {
      const path = issue.path.join(".") || "(root)";
      return `  - ${path}: ${issue.message}`;
    })
    .join("\n");

  console.error(`Invalid environment variables:\n${issues}`);
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof envSchema>;