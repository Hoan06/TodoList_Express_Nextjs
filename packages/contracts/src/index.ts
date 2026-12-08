import { oc } from "@orpc/contract";

/**
 * Contract gốc của ứng dụng.
 *
 * Các module (auth, task...) sẽ được khai báo ở đây khi làm Task 3, 4.
 * Frontend và backend cùng import từ `@app/contract` để dùng chung kiểu dữ liệu.
 */
export const contract = oc.router({});

export type Contract = typeof contract;