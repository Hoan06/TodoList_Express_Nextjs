import { oc } from "@orpc/contract";

/**
 * Contract gốc của ứng dụng.
 *
 * Các module (auth, task...) sẽ được khai báo ở đây khi làm Task 3, 4.
 * Frontend và backend cùng import từ `@app/contract` để dùng chung kiểu dữ liệu.
 *
 * Lưu ý: export "./openapi" (src/openapi.ts) và script "openapi:generate"
 * (scripts/generate-openapi.ts) đã được khai báo từ Task 1, nhưng hai file này
 * chỉ được tạo ở Task 3 — chạy `pnpm openapi:generate` trước Task 3 sẽ báo thiếu file.
 */
export const contract = oc.router({});

export type Contract = typeof contract;
