import type { NextFunction, Request, Response } from "express";

/**
 * Lấy HTTP status do middleware/body-parser gắn vào lỗi (400, 413, 415...).
 * Chỉ chấp nhận 4xx — mọi lỗi khác coi là 500.
 */
function getClientErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const { status, statusCode } = error as {
    status?: unknown;
    statusCode?: unknown;
  };
  const candidate =
    typeof status === "number"
      ? status
      : typeof statusCode === "number"
        ? statusCode
        : undefined;

  return candidate !== undefined && candidate >= 400 && candidate <= 499
    ? candidate
    : undefined;
}

function codeForStatus(status: number): string {
  switch (status) {
    case 413:
      return "PAYLOAD_TOO_LARGE";
    case 415:
      return "UNSUPPORTED_MEDIA_TYPE";
    default:
      return status >= 400 && status < 500
        ? "BAD_REQUEST"
        : "INTERNAL_SERVER_ERROR";
  }
}

/**
 * Error handler chung của Express.
 * Phải giữ đủ 4 tham số để Express nhận diện đây là error middleware.
 *
 * - Lỗi 4xx do client (JSON sai, body quá lớn...) giữ nguyên status và message.
 * - Lỗi 5xx luôn trả message chung, không lộ chi tiết nội bộ.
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

  const clientStatus = getClientErrorStatus(error);
  const status = clientStatus ?? 500;
  const message =
    clientStatus !== undefined
      ? error instanceof Error && error.message
        ? error.message
        : "Bad Request"
      : "Internal Server Error";

  response.status(status).json({
    error: {
      code: codeForStatus(status),
      message,
    },
  });
}
