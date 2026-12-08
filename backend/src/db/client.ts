import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "../config/env";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

export const db = drizzle(pool);

/** Dùng cho health check: ném lỗi nếu không kết nối / truy vấn được DB. */
export async function checkDatabase(): Promise<void> {
  await pool.query("SELECT 1");
}