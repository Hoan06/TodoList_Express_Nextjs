import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "../config/env";
import * as schema from "./schema";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  // Tránh /health bị treo vô hạn khi DB không phản hồi.
  connectionTimeoutMillis: 5_000,
});

// Bắt buộc phải có listener: client rảnh bị mất kết nối sẽ phát "error",
// không có listener thì process bị crash.
pool.on("error", (error: Error) => {
  console.error("[db] idle client error:", error.message);
});

export const db = drizzle(pool, { schema });

/** Dùng cho health check: ném lỗi nếu không kết nối / truy vấn được DB. */
export async function checkDatabase(): Promise<void> {
  await pool.query("SELECT 1");
}
