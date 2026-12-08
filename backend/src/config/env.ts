import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const httpUrl = (name: string) =>
  z
    .string()
    .refine(isHttpUrl, `${name} must be a valid http:// or https:// URL`);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce
      .number()
      .int()
      .positive()
      .max(65535, "PORT must be between 1 and 65535")
      .default(4000),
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
    BETTER_AUTH_URL: httpUrl("BETTER_AUTH_URL"),
    // Chuẩn hoá về origin để cors so khớp đúng header Origin của trình duyệt
    // (tránh trường hợp cấu hình có dấu "/" ở cuối).
    FRONTEND_URL: httpUrl("FRONTEND_URL").transform(
      (value) => new URL(value).origin,
    ),
  })
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === "production" &&
      data.BETTER_AUTH_SECRET.startsWith("change-me")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["BETTER_AUTH_SECRET"],
        message:
          "BETTER_AUTH_SECRET must not use the placeholder value in production",
      });
    }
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
