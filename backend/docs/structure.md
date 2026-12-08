# Cấu trúc dự án — Backend Todo List

> Kế hoạch các bước: xem [tasks.md](./tasks.md). Cột **Task** cho biết file được tạo ở task nào.

## 1. Tổng quan thư mục gốc

```
Bai_Tong_Hop/
├── pnpm-workspace.yaml        # packages: frontend, backend, packages/*            (Task 1)
├── pnpm-lock.yaml             # lockfile chung cho cả workspace                    (Task 1)
├── docker-compose.yml         # postgres:17 + redis:7-alpine                       (Task 1)
├── Readme.md
├── packages/
│   └── contracts/             # ⭐ @app/contract — khai báo API (nguồn sự thật duy nhất)
├── backend/                   # Express 5 + oRPC + better-auth + Drizzle — implement contract
└── frontend/                  # Next.js 16 — gọi API theo contract
```

> Thư mục `contracts/` hiện ở root sẽ được **chuyển** thành `packages/contracts/` (Task 1).

**Nguyên tắc contract-first:**

```
packages/contracts (khai báo API)
        │
        ├──▶ backend: viết router implement contract   (TypeScript bắt buộc khớp)
        ├──▶ OpenAPI spec: SINH TỰ ĐỘNG từ contract     (openapi.json, /docs)
        └──▶ frontend: gọi API với type suy ra từ contract
```

## 2. `packages/contracts/` — `@app/contract`

Chỉ chứa **khai báo** (Zod schema + oRPC contract), không có logic, không truy cập DB. Frontend và backend cùng import.

```
packages/contracts/
├── package.json               # name: @app/contract
│                              # exports: "." → src/index.ts
│                              #          "./openapi" → src/openapi.ts               (Task 1)
├── openapi.json               # spec sinh ra bởi `pnpm openapi:generate` (commit)  (Task 3, 4)
├── scripts/
│   └── generate-openapi.ts    # ghi openapi.json từ contract                       (Task 3)
└── src/
    ├── index.ts               # contract gốc { auth, task } + export type Contract (Task 3, 4)
    ├── openapi.ts             # generateOpenAPI(): OpenAPIGenerator + ZodToJsonSchemaConverter (Task 3)
    ├── schemas/
    │   ├── common.schema.ts   # IdInput (uuid), PaginationInput, Paginated<T>     (Task 3)
    │   ├── user.schema.ts     # UserSchema (id, name, email)                      (Task 3)
    │   └── task.schema.ts     # TaskSchema, CreateTaskInput, UpdateTaskInput,
    │                          # ListTaskInput                                     (Task 4)
    ├── auth.contract.ts       # auth.me                                            (Task 3)
    └── task.contract.ts       # task.list / get / create / update / delete         (Task 4)
```

Tách `./openapi` thành export riêng để frontend import `@app/contract` không kéo theo `@orpc/openapi`.

## 3. `backend/`

```
backend/
├── docs/
│   ├── tasks.md
│   └── structure.md
├── drizzle/                   # migration SQL sinh bởi drizzle-kit (commit vào git) (Task 2)
├── tests/                                                                          (Task 4)
│   ├── setup.ts               # khởi tạo DB test, dọn dữ liệu giữa các test
│   ├── helpers.ts             # tạo user + lấy cookie session
│   ├── auth.test.ts
│   └── task.test.ts           # kịch bản phân quyền user A / user B
├── .env                       # không commit
├── .env.example                                                                    (Task 1)
├── drizzle.config.ts                                                               (Task 2)
├── tsup.config.ts             # build ESM, bundle cả @app/contract                 (Task 1)
├── tsconfig.json
├── package.json               # dependency: @app/contract@workspace:*              (Task 1)
└── src/
    ├── index.ts               # khởi động server, graceful shutdown                (Task 1)
    ├── app.ts                 # tạo Express app, gắn middleware theo đúng thứ tự   (Task 1)
    │
    ├── config/
    │   └── env.ts             # validate biến môi trường bằng Zod                  (Task 1)
    │
    ├── db/
    │   ├── client.ts          # pg Pool + drizzle(pool, { schema })                (Task 1)
    │   └── schema/
    │       ├── index.ts       # export * toàn bộ schema                            (Task 2)
    │       ├── auth.schema.ts # user, account, verification, session (better-auth) (Task 2)
    │       └── task.schema.ts # bảng task + relations                              (Task 2)
    │
    ├── lib/
    │   └── redis.ts           # ioredis client                                     (Task 1)
    │
    ├── auth/
    │   └── auth.ts            # betterAuth: drizzleAdapter + Redis secondaryStorage (Task 3)
    │
    ├── middlewares/
    │   └── error-handler.ts   # bắt lỗi chung của Express                          (Task 1)
    │
    ├── orpc/
    │   ├── context.ts         # kiểu Context ban đầu ({ headers })                 (Task 3)
    │   ├── base.ts            # pub = implement(contract), authed = pub.use(...)   (Task 3)
    │   ├── router.ts          # ghép router gốc: { auth, task }                    (Task 3, 4)
    │   ├── rpc.handler.ts     # RPCHandler      → /rpc       (frontend dùng)       (Task 3)
    │   ├── openapi.handler.ts # OpenAPIHandler  → /api/v1    (REST theo spec)      (Task 3)
    │   └── docs.ts            # GET /openapi.json + GET /docs (Scalar UI)          (Task 3)
    │
    └── modules/               # router implement contract (viết SAU contract)
        ├── auth/
        │   └── auth.router.ts     # implement contracts/auth.contract.ts           (Task 3)
        └── task/
            ├── task.repository.ts # truy vấn Drizzle, MỌI hàm bắt buộc có userId   (Task 4)
            └── task.router.ts     # implement contracts/task.contract.ts           (Task 4)
```

## 4. Quy trình Contract → Router → OpenAPI

### 4.1 Các bước khi thêm / sửa một API

```
1. Khai báo contract     packages/contracts/src/<module>.contract.ts (+ schemas/)
2. Đăng ký               packages/contracts/src/index.ts
3. Viết router           backend/src/modules/<module>/<module>.router.ts
                         backend/src/modules/<module>/<module>.repository.ts (nếu cần DB)
4. Đăng ký router        backend/src/orpc/router.ts
5. pnpm typecheck        → router thiếu procedure / sai kiểu input-output là lỗi biên dịch
6. pnpm openapi:generate → cập nhật packages/contracts/openapi.json
```

Không bao giờ viết router trước rồi mới "bổ sung" contract.

### 4.2 Ánh xạ 1-1

| Contract (`packages/contracts/src`) | Router (`backend/src/modules`) | Repository |
|-------------------------------------|--------------------------------|------------|
| `auth.contract.ts` | `auth/auth.router.ts` | — |
| `task.contract.ts` | `task/task.router.ts` | `task/task.repository.ts` |
| `<x>.contract.ts` | `<x>/<x>.router.ts` | `<x>/<x>.repository.ts` |

### 4.3 Mỗi procedure trong contract phải khai báo

| Thành phần | Dùng cho | Ví dụ |
|------------|----------|-------|
| `.route({ method, path })` | Đường dẫn REST trong OpenAPI | `{ method: "PATCH", path: "/tasks/{id}" }` |
| `.route({ summary, description, tags })` | Mô tả trong OpenAPI / tài liệu | `tags: ["Task"]` |
| `.input(Schema)` | Validate input + schema request trong OpenAPI | `UpdateTaskInput` |
| `.output(Schema)` | Validate output + schema response trong OpenAPI | `TaskSchema` |
| `.errors({...})` | Lỗi có kiểu, xuất hiện trong OpenAPI | `NOT_FOUND: { message: "Task not found" }` |
| `.meta({ auth: true })` | Cho biết procedure cần đăng nhập → router dùng `authed`; OpenAPI thêm `security` | |

Ví dụ khai báo (minh hoạ quy ước, không phải code cuối cùng):

```ts
update: oc
  .route({ method: "PATCH", path: "/tasks/{id}", summary: "Cập nhật task", tags: ["Task"] })
  .meta({ auth: true })
  .errors({ NOT_FOUND: { message: "Task not found" } })
  .input(UpdateTaskInput)
  .output(TaskSchema)
```

### 4.4 Quy tắc khi viết router

1. **Không sửa contract** trong lúc viết router. Contract sai → sửa contract trước (bước 1), rồi mới sửa router.
2. `meta.auth = true` → dùng `authed.<module>.<procedure>.handler(...)`, ngược lại dùng `pub`.
3. `userId` chỉ lấy từ `context.user.id`, không bao giờ từ input.
4. Truy vấn DB đặt trong `<module>.repository.ts`, router không gọi Drizzle trực tiếp.
5. Chỉ ném lỗi đã khai báo trong `.errors()` của contract (`errors.NOT_FOUND()`…).
6. `pnpm typecheck` phải pass.

### 4.5 OpenAPI sinh từ contract

| Thành phần | Mô tả |
|------------|-------|
| `packages/contracts/src/openapi.ts` | `generateOpenAPI()` dùng `OpenAPIGenerator` (`@orpc/openapi`) + `ZodToJsonSchemaConverter` (`@orpc/zod/zod4`), sinh **từ contract** (không cần router). Khai báo `securitySchemes` cookie cho procedure `meta.auth`. |
| `pnpm openapi:generate` | Ghi ra `packages/contracts/openapi.json` (commit để review thay đổi API qua diff). |
| `GET /openapi.json` (backend) | Trả spec sinh lúc khởi động. |
| `GET /docs` (backend) | Scalar API Reference đọc `/openapi.json`, thử gọi API trực tiếp. |
| `/api/v1/*` (backend) | `OpenAPIHandler` phục vụ REST đúng như spec (method + path khai báo trong `.route()`). |

Cùng một router phục vụ cả hai: `/rpc` (frontend dùng qua oRPC client) và `/api/v1` (REST theo OpenAPI).

## 5. Biến môi trường (`.env.example`)

| Biến | Ví dụ | Mô tả |
|------|-------|-------|
| `NODE_ENV` | `development` | `/docs` chỉ bật khi không phải production |
| `PORT` | `4000` | |
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/app` | Postgres |
| `REDIS_URL` | `redis://localhost:6379` | Redis lưu session |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | ≥ 32 ký tự |
| `BETTER_AUTH_URL` | `http://localhost:4000` | URL của backend |
| `FRONTEND_URL` | `http://localhost:3000` | CORS + trustedOrigins |

## 6. Lưu trữ dữ liệu

| Dữ liệu | Nơi lưu |
|---------|---------|
| `user`, `account`, `verification`, `task` | PostgreSQL (Drizzle) |
| Session đăng nhập | Redis (`secondaryStorage` của better-auth, có TTL) |
| Rate limit đăng nhập | Redis |

Quan hệ: `user (1) ──< (n) task` — `task.user_id → user.id`, `ON DELETE CASCADE`.

## 7. Endpoint

| Nhóm | oRPC (`/rpc`) | REST (`/api/v1`, theo OpenAPI) | Ghi chú |
|------|---------------|--------------------------------|---------|
| Health | — | `GET /health` | kiểm tra DB + Redis |
| Tài liệu | — | `GET /openapi.json`, `GET /docs` | sinh từ contract |
| Auth (better-auth) | — | `POST /api/auth/sign-up/email` | đăng ký |
| | — | `POST /api/auth/sign-in/email` | đăng nhập, set cookie |
| | — | `POST /api/auth/sign-out` | xoá session trên Redis |
| | — | `GET /api/auth/get-session` | session hiện tại |
| User | `auth.me` | `GET /api/v1/me` | cần đăng nhập |
| Task | `task.list` | `GET /api/v1/tasks` | lọc `completed`, phân trang |
| | `task.get` | `GET /api/v1/tasks/{id}` | |
| | `task.create` | `POST /api/v1/tasks` | |
| | `task.update` | `PATCH /api/v1/tasks/{id}` | cập nhật một phần |
| | `task.delete` | `DELETE /api/v1/tasks/{id}` | |

Các endpoint `/api/auth/*` do better-auth cung cấp, không thuộc contract. (Tuỳ chọn: gộp spec của better-auth bằng plugin `openAPI()` của better-auth.)

## 8. Luồng xử lý request

Thứ tự middleware trong `app.ts`:

```
cors
 → /api/auth/*splat   → better-auth (toNodeHandler)   ┐
 → /rpc{/*path}       → oRPC RPCHandler                │ đặt TRƯỚC express.json()
 → /api/v1{/*path}    → oRPC OpenAPIHandler            ┘ vì tự đọc body
 → express.json()
 → /health, /openapi.json, /docs
 → error-handler
```

Luồng một request cần đăng nhập, ví dụ `task.update`:

```
Client (cookie session)
  → RPCHandler / OpenAPIHandler
  → Zod validate input (theo contract)        ── sai → 400 BAD_REQUEST
  → middleware `authed`
      auth.api.getSession() → đọc Redis        ── không có → 401 UNAUTHORIZED
      context.user = session.user
  → task.router: userId = context.user.id      (không lấy userId từ input)
  → task.repository.update(userId, id, data)
      UPDATE task ... WHERE id = :id AND user_id = :userId
                                               ── 0 dòng → 404 NOT_FOUND
  → Zod validate output → trả về client
```

## 9. Nguyên tắc phân quyền

1. `userId` **chỉ** lấy từ session (`context.user.id`), không bao giờ nhận từ client; schema input trong contract không có field `userId`.
2. Mọi hàm trong `task.repository.ts` có `userId` là tham số bắt buộc; mọi câu truy vấn đều có `WHERE user_id = :userId`.
3. Task không tồn tại hoặc thuộc user khác → đều trả `NOT_FOUND` (không lộ sự tồn tại).
4. Tất cả procedure `task.*` có `meta.auth = true` và đi qua middleware `authed`.
