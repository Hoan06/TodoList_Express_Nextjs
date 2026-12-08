import type { NextFunction, Request, Response } from "express";

import { env } from "../config/env";

/**
 * Error handler chung của Express.
 * Phải giữ đủ 4 tham số để Express nhận diện đây là error middleware.
 */
export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction,
): void {
  console.error("[error]", error);

  if (response.headersSent) {
    return;
  }

  const message =
    env.NODE_ENV === "production" || !(error instanceof Error)
      ? "Internal Server Error"
      : error.message;

  response.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message,
    },
  });
}