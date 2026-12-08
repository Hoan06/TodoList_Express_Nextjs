# Backend Tasks — Todo List App

> Mục tiêu: API cho ứng dụng Todo có đăng ký / đăng nhập. Mỗi user chỉ được CRUD task của chính mình, không xem hay thao tác được task của người khác.
>
> Stack: Express 5 · oRPC (contract-first) · better-auth (session lưu Redis) · Drizzle ORM + PostgreSQL · Zod · OpenAPI
>
> Cấu trúc thư mục & quy trình Contract → Router → OpenAPI: xem [structure.md](./structure.md)

| # | Task | Phụ thuộc |
|---|------|-----------|
| 1 | Nền tảng dự án, hạ tầng & package contracts | — |
| 2 | Database schema với Drizzle | Task 1 |
| 3 | Xác thực (better-auth + Redis) + hạ tầng oRPC & OpenAPI | Task 2 |
| 4 | Task CRUD: contract → router → OpenAPI, phân quyền theo owner | Task 3 |

**Quy trình cho mọi API (Task 3, 4):** khai báo contract trong `packages/contracts` **trước** → viết router trong `backend/src/modules/` implement contract → `pnpm typecheck` → `pnpm openapi:generate`. Chi tiết: mục 4 trong [structure.md](./structure.md).

---

## Task 1 — Nền tảng dự án, hạ tầng & package contracts

**Mục tiêu:** Có workspace với package `@app/contract`, một server Express 5 chạy được, đọc cấu hình an toàn, kết nối được Postgres và Redis.

### Việc cần làm
- [x] `pnpm-workspace.yaml` ở thư mục gốc: `frontend`, `backend`, `packages/*`. Gộp lockfile về root, xoá `pnpm-workspace.yaml` / `pnpm-lock.yaml` riêng lẻ trong từng package.
- [x] Chuyển `contracts/` (root) → `packages/contracts/`, giữ tên package `@app/contract`.
  - `package.json`: `exports` gồm `"."` → `./src/index.ts` và `"./openapi"` → `./src/openapi.ts`, script `openapi:generate`.
  - Cài thêm: `@orpc/openapi`, `@orpc/zod`; dev: `tsx`, `typescript`.
  - Tạo khung `src/index.ts` (contract rỗng), `tsconfig.json`.
- [x] Backend: thêm `@app/contract@workspace:*`, `@orpc/openapi`; cài `drizzle-orm`, `drizzle-kit` (dev).
- [x] Chỉnh `tsconfig.json` cho Node (`types: ["node"]`, `moduleResolution: "Bundler"`, `noEmit`), thêm `tsup.config.ts` (`noExternal: ["@app/contract"]`).
- [x] Scripts backend: `dev`, `build`, `start`, `typecheck`, `db:generate`, `db:migrate`, `db:studio`.
- [x] `docker-compose.yml` ở root: `postgres:17`, `redis:7-alpine`.
- [x] `src/config/env.ts`: validate biến môi trường bằng Zod, sai thì in lỗi và thoát. Thêm `.env.example`.
- [x] `src/db/client.ts` (Drizzle + `pg` Pool), `src/lib/redis.ts` (ioredis).
- [x] `src/app.ts` + `src/index.ts`: Express app, CORS (`credentials: true`, origin = `FRONTEND_URL`), `GET /health` (kiểm tra DB + Redis), error handler chung, graceful shutdown (đóng Pool + Redis).

### Tiêu chí hoàn thành
- `pnpm install` ở root chạy một lần cho cả workspace; backend import được `@app/contract`.
- `docker compose up -d` → `pnpm dev` chạy không lỗi.
- `GET /health` trả `200 { db: "ok", redis: "ok" }`.
- Thiếu / sai biến môi trường → server không khởi động và báo rõ biến nào sai.
- `pnpm typecheck` và `pnpm build` thành công.

---

## Task 2 — Database schema với Drizzle

**Mục tiêu:** Định nghĩa toàn bộ bảng bằng Drizzle và có migration chạy được.

### Việc cần làm
- [ ] `drizzle.config.ts` (dialect `postgresql`, schema `src/db/schema`, output `drizzle/`).
- [ ] `src/db/schema/auth.schema.ts`: các bảng của better-auth (`user`, `account`, `verification`, `session`) — sinh bằng `@better-auth/cli generate` để đúng định dạng của adapter Drizzle.
- [ ] `src/db/schema/task.schema.ts`: bảng `task`
  | Cột | Kiểu | Ghi chú |
  |-----|------|---------|
  | `id` | `uuid` PK | `defaultRandom()` |
  | `user_id` | `text` NOT NULL | FK → `user.id`, `ON DELETE CASCADE` |
  | `title` | `varchar(200)` NOT NULL | |
  | `description` | `text` | nullable |
  | `completed` | `boolean` NOT NULL | default `false` |
  | `due_date` | `timestamptz` | nullable |
  | `created_at` | `timestamptz` NOT NULL | default `now()` |
  | `updated_at` | `timestamptz` NOT NULL | default `now()`, cập nhật khi sửa |
- [ ] Index `(user_id, created_at)` để truy vấn danh sách task theo user.
- [ ] Khai báo `relations` giữa `user` ↔ `task`.
- [ ] `src/db/schema/index.ts` export toàn bộ schema.
- [ ] Chạy `db:generate` → commit thư mục `drizzle/`, chạy `db:migrate`.

### Tiêu chí hoàn thành
- `pnpm db:migrate` trên DB trống tạo đủ bảng, không lỗi.
- Xoá một user → các task của user đó bị xoá theo (cascade).
- `pnpm db:studio` xem được các bảng.

---

## Task 3 — Xác thực + hạ tầng oRPC & OpenAPI

**Mục tiêu:** User đăng ký / đăng nhập / đăng xuất được; session lưu Redis; oRPC chặn request chưa đăng nhập; OpenAPI spec sinh được từ contract.

### Việc cần làm
- [ ] **better-auth** (`src/auth/auth.ts`):
  - `database: drizzleAdapter(db, { provider: "pg", schema })`
  - `secondaryStorage` dùng Redis (`get` / `set` với TTL / `delete`) → session lưu Redis, **không** lưu DB.
  - `emailAndPassword: { enabled: true }`, độ dài mật khẩu tối thiểu.
  - `session.expiresIn` (7 ngày), `session.updateAge` (1 ngày); `rateLimit` dùng `secondary-storage`; `trustedOrigins: [FRONTEND_URL]`.
  - Mount `toNodeHandler(auth)` tại `/api/auth/*splat` — **trước** `express.json()`.
- [ ] **Bước 1 — Contract** (`packages/contracts/src`):
  - `schemas/common.schema.ts`: `IdInput`, `PaginationInput`.
  - `schemas/user.schema.ts`: `UserSchema`.
  - `auth.contract.ts`: `auth.me` — `.route({ method: "GET", path: "/me", tags: ["Auth"] })`, `.meta({ auth: true })`, output `UserSchema`.
  - `index.ts`: contract gốc `{ auth }` + `export type Contract`.
- [ ] **OpenAPI từ contract** (`packages/contracts`):
  - `src/openapi.ts`: `generateOpenAPI()` với `OpenAPIGenerator` + `ZodToJsonSchemaConverter`; `info` (title, version), `servers` (`/api/v1`), `securitySchemes` dạng cookie session.
  - `scripts/generate-openapi.ts` + script `openapi:generate` → ghi `openapi.json`.
- [ ] **Hạ tầng oRPC** (`backend/src/orpc`):
  - `context.ts`: kiểu context ban đầu (`headers`).
  - `base.ts`: `pub` = `implement(contract).$context<Context>()`; `authed` = `pub.use(...)` — `auth.api.getSession`, không có → `ORPCError("UNAUTHORIZED")`, có → đưa `user` vào context.
  - `rpc.handler.ts`: `RPCHandler` tại `/rpc{/*path}`.
  - `openapi.handler.ts`: `OpenAPIHandler` tại `/api/v1{/*path}`.
  - `docs.ts`: `GET /openapi.json` (từ `generateOpenAPI()`), `GET /docs` (Scalar UI, tắt ở production).
  - Cả hai handler mount **trước** `express.json()`.
  - [ ] Trong `app.ts`, giữ `express.json()` **sau** `/api/auth`, `/rpc`, `/api/v1` (better-auth và oRPC tự đọc body).
- [ ] **Bước 2 — Router:** `src/modules/auth/auth.router.ts` implement `auth.contract.ts`, đăng ký vào `src/orpc/router.ts`.

### Tiêu chí hoàn thành
- `POST /api/auth/sign-up/email` tạo user mới, trả cookie session.
- `POST /api/auth/sign-in/email` sai mật khẩu → lỗi; đúng → cookie session.
- Sau khi đăng nhập, Redis có key session (`redis-cli KEYS *`); bảng `session` trong Postgres trống.
- `POST /api/auth/sign-out` → key session bị xoá khỏi Redis.
- `/rpc/auth/me` và `GET /api/v1/me`: không có cookie → `401`; có cookie → trả đúng user.
- `pnpm openapi:generate` tạo `openapi.json` có `GET /me`; `/docs` hiển thị và thử gọi được.
- `pnpm typecheck` pass (router khớp contract).

---

## Task 4 — Task CRUD + phân quyền theo owner

**Mục tiêu:** User đã đăng nhập CRUD được task của mình; tuyệt đối không đọc / sửa / xoá được task của người khác. API task có trong OpenAPI.

### Việc cần làm
- [ ] **Bước 1 — Contract** (`packages/contracts/src`):
  - `schemas/task.schema.ts`: `TaskSchema`, `CreateTaskInput`, `UpdateTaskInput`, `ListTaskInput` (Zod: `title` 1–200 ký tự, `description` ≤ 2000, `dueDate` optional… — **không** có field `userId`).
  - `task.contract.ts` (tất cả `meta.auth = true`, `tags: ["Task"]`):
    | Procedure | Route | Errors |
    |-----------|-------|--------|
    | `task.list` | `GET /tasks` — lọc `completed`, `limit` / `offset`, sắp xếp `createdAt` | — |
    | `task.get` | `GET /tasks/{id}` | `NOT_FOUND` |
    | `task.create` | `POST /tasks` | — |
    | `task.update` | `PATCH /tasks/{id}` | `NOT_FOUND` |
    | `task.delete` | `DELETE /tasks/{id}` | `NOT_FOUND` |
  - `description` của mỗi procedure ghi rõ: *chỉ thao tác task của user hiện tại; task của user khác coi như không tồn tại*.
  - Đăng ký vào `index.ts` → `{ auth, task }`.
- [ ] **Bước 2 — Router** (implement contract):
  - `src/modules/task/task.repository.ts`: **mọi hàm bắt buộc nhận `userId`**, luôn có `WHERE user_id = :userId` (kể cả `update` / `delete`).
  - `src/modules/task/task.router.ts`: dùng `authed`, `userId` từ `context.user.id`, chỉ ném lỗi khai báo trong contract.
  - Đăng ký vào `src/orpc/router.ts`.
- [ ] **Bước 3 — OpenAPI:** `pnpm openapi:generate`, commit `openapi.json`; kiểm tra trên `/docs`.
- [ ] Review router theo mục 4.4 của [structure.md](./structure.md).
- [ ] Test (Vitest + Supertest): tạo 2 user A, B, kiểm tra các kịch bản bên dưới (qua `/rpc` và ít nhất một vài case qua `/api/v1`).

### Tiêu chí hoàn thành
- User A: tạo / xem danh sách / xem chi tiết / sửa / xoá task của mình thành công.
- `task.list` của A chỉ chứa task của A.
- A gọi `get` / `update` / `delete` với `id` task của B → `NOT_FOUND`, dữ liệu của B không đổi.
- Gửi kèm `userId` trong input → bị Zod loại bỏ, không ảnh hưởng owner.
- Input sai (title rỗng, quá dài, `id` không phải uuid) → `400 BAD_REQUEST` kèm chi tiết lỗi Zod.
- Chưa đăng nhập → mọi procedure `task.*` trả `401`.
- `openapi.json` có đủ 5 endpoint `/tasks`, đúng schema request/response và lỗi `404`.
- `pnpm typecheck` pass.
