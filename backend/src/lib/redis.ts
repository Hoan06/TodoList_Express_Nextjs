import Redis from "ioredis";

import { env } from "../config/env";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 2,
});

const ERROR_LOG_INTERVAL_MS = 5_000;
let lastErrorLogAt = 0;

/** AggregateError của lỗi kết nối thường có message rỗng — lấy message của lỗi con. */
function describeRedisError(error: Error): string {
  if (error instanceof AggregateError && error.errors.length > 0) {
    const details = error.errors
      .map((inner) =>
        inner instanceof Error ? inner.message || inner.name : String(inner),
      )
      .filter((detail) => detail.length > 0)
      .join("; ");

    if (details) {
      return details;
    }
  }

  return error.message || error.name || "unknown error";
}

redis.on("error", (error: Error) => {
  const now = Date.now();

  // Redis mất kết nối có thể phát lỗi liên tục — giới hạn tần suất log.
  if (now - lastErrorLogAt < ERROR_LOG_INTERVAL_MS) {
    return;
  }
  lastErrorLogAt = now;

  const code = (error as Error & { code?: string }).code;
  console.error(
    `[redis] error${code ? ` (${code})` : ""}: ${describeRedisError(error)}`,
  );
});
