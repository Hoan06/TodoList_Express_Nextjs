import cors from "cors";
import express, { type Express, type Request, type Response } from "express";

import { env } from "./config/env";
import { checkDatabase } from "./db/client";
import { redis } from "./lib/redis";
import { errorHandler } from "./middlewares/error-handler";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    }),
  );

  // Các handler đọc body riêng (better-auth, oRPC) sẽ được gắn TRƯỚC express.json()
  // ở Task 3. Với Task 1, chỉ cần JSON parser cho các route thông thường.
  app.use(express.json());

  app.get("/health", async (_request: Request, response: Response) => {
    const [dbResult, redisResult] = await Promise.allSettled([
      checkDatabase(),
      redis.ping(),
    ]);

    const db = dbResult.status === "fulfilled" ? "ok" : "error";
    const redisStatus = redisResult.status === "fulfilled" ? "ok" : "error";
    const healthy = db === "ok" && redisStatus === "ok";

    response.status(healthy ? 200 : 503).json({ db, redis: redisStatus });
  });

  app.use(errorHandler);

  return app;
}
