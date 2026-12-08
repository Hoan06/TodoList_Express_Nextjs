import { createApp } from "./app";
import { env } from "./config/env";
import { pool } from "./db/client";
import { redis } from "./lib/redis";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[server] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
});

let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  console.log(`[server] received ${signal}, shutting down...`);

  const forceExit = setTimeout(() => {
    console.error("[server] forced shutdown after timeout");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close((error) => {
    if (error) {
      console.error("[server] error while closing:", error);
    }

    void Promise.allSettled([pool.end(), redis.quit()]).then(() => {
      clearTimeout(forceExit);
      process.exit(error ? 1 : 0);
    });
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
