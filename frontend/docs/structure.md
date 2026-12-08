# Cấu trúc dự án — Frontend Todo List

> Kế hoạch các bước: xem [tasks.md](./tasks.md). Cột **Task** cho biết file được tạo ở task nào.
>
> Contract API nằm ở `packages/contracts` (`@app/contract`): xem [backend/docs/structure.md](../../backend/docs/structure.md) (mục 2, 4).

## 1. Vị trí trong workspace

```
Bai_Tong_Hop/
├── pnpm-workspace.yaml
├── packages/
│   └── contracts/            # ⭐ @app/contract — khai báo API, OpenAPI sinh từ đây
├── backend/                  # implement contract
└── frontend/                 # Next.js 16 — gọi API theo contract
```

Frontend phụ thuộc `@app/contract@workspace:*`, **không** phụ thuộc package `backend`. Chỉ import từ `@app/contract` (không import `@app/contract/openapi`).

## 2. `frontend/`

```
frontend/
├── docs/
│   ├── tasks.md
│   └── structure.md
├── public/
├── .env.local                 # không commit
├── .env.example                                                                    (Task 1)
├── next.config.ts             # transpilePackages [@app/contract], rewrites /api/auth + /rpc       (Task 1)
├── package.json
├── tsconfig.json
└── src/
    ├── proxy.ts               # chặn route theo cookie session (thay middleware.ts) (Task 2)
    │
    ├── app/
    │   ├── layout.tsx         # html lang="vi", QueryProvider                      (Task 1)
    │   ├── page.tsx           # redirect → /tasks                                  (Task 2)
    │   ├── not-found.tsx                                                           (Task 3)
    │   ├── globals.css
    │   ├── (auth)/            # trang công khai
    │   │   ├── layout.tsx     # khung căn giữa cho form                            (Task 2)
    │   │   ├── sign-in/page.tsx                                                    (Task 2)
    │   │   └── sign-up/page.tsx                                                    (Task 2)
    │   └── (protected)/       # cần đăng nhập
    │       ├── layout.tsx     # kiểm tra session ở server + header/UserMenu        (Task 2)
    │       └── tasks/
    │           ├── page.tsx       # danh sách + lọc + phân trang + form tạo         (Task 3, 4)
    │           ├── loading.tsx    # skeleton                                       (Task 3)
    │           └── [id]/page.tsx  # chi tiết + sửa + xoá                           (Task 3, 4)
    │
    ├── config/
    │   └── env.ts             # validate biến môi trường bằng Zod                  (Task 1)
    │
    ├── lib/
    │   ├── orpc/
    │   │   ├── client.ts      # createORPCClient + RPCLink (browser / server)      (Task 1)
    │   │   └── query.ts       # orpc = createTanstackQueryUtils(client)            (Task 1)
    │   ├── query/
    │   │   ├── query-client.ts # tạo QueryClient + xử lý UNAUTHORIZED toàn cục     (Task 1, 2)
    │   │   └── get-query-client.ts # QueryClient cho server (prefetch)            (Task 3)
    │   ├── auth-client.ts     # createAuthClient (better-auth/react)               (Task 1)
    │   └── utils.ts           # cn(), formatDate()...                              (Task 1)
    │
    ├── providers/
    │   └── query-provider.tsx # QueryClientProvider + Devtools                     (Task 1)
    │
    ├── components/
    │   ├── ui/                # Button, Input, Textarea, Checkbox, Dialog,
    │   │                      # Spinner, Toast, FormError                          (Task 1, 4)
    │   └── layout/
    │       └── app-header.tsx                                                      (Task 2)
    │
    └── features/              # 🤖 phần api/ do AI SINH từ contract
        ├── auth/
        │   ├── schemas.ts         # SignUpSchema, SignInSchema (form, không thuộc contract) (Task 2)
        │   ├── api/
        │   │   └── auth.queries.ts # ← contracts/auth.contract.ts: useMe          (Task 2)
        │   └── components/
        │       ├── sign-in-form.tsx                                                (Task 2)
        │       ├── sign-up-form.tsx                                                (Task 2)
        │       └── user-menu.tsx                                                   (Task 2)
        └── task/
            ├── api/
            │   ├── task.keys.ts      # ← contract: query key của module task       (Task 3)
            │   ├── task.queries.ts   # ← contract: useTaskList, useTask            (Task 3)
            │   └── task.mutations.ts # ← contract: useCreate/Update/Delete/ToggleTask (Task 4)
            ├── hooks/
            │   └── use-task-filters.ts # đọc/ghi status, page trên URL             (Task 3)
            └── components/
                ├── task-list.tsx                                                   (Task 3)
                ├── task-item.tsx                                                   (Task 3, 4)
                ├── task-filter.tsx                                                 (Task 3)
                ├── pagination.tsx                                                  (Task 3)
                ├── task-form.tsx         # dùng chung cho tạo + sửa                (Task 4)
                └── delete-task-dialog.tsx                                          (Task 4)
```

## 3. Quy ước Contract → Hooks (để AI sinh code)

### 3.1 Quy trình

```
1. Khai báo contract        packages/contracts/src/<module>.contract.ts
2. AI sinh (frontend)        src/features/<module>/api/<module>.keys.ts
                             src/features/<module>/api/<module>.queries.ts     (procedure đọc)
                             src/features/<module>/api/<module>.mutations.ts   (procedure ghi)
3. Component dùng hook       src/features/<module>/components/*
4. pnpm build                → TypeScript bắt lỗi nếu hook không khớp contract
```

Khi contract thay đổi → sinh lại `api/` của module đó → TypeScript chỉ ra các component cần sửa.

### 3.2 Ánh xạ 1-1

| Contract (`packages/contracts/src`) | File sinh ra (frontend) |
|--------------------|-------------------------|
| `auth.contract.ts` | `features/auth/api/auth.queries.ts` |
| `task.contract.ts` | `features/task/api/task.keys.ts`, `task.queries.ts`, `task.mutations.ts` |
| `<x>.contract.ts` | `features/<x>/api/<x>.keys.ts`, `<x>.queries.ts`, `<x>.mutations.ts` |

### 3.3 Phân loại procedure

| Procedure | Loại | Hook sinh ra |
|-----------|------|--------------|
| `list`, `get`, `me`, `find*`, `search*` | query | `use<Module>List`, `use<Module>`, `useMe` dùng `orpc.x.y.queryOptions(...)` |
| `create`, `update`, `delete`, `toggle`, ... | mutation | `use<Action><Module>` dùng `orpc.x.y.mutationOptions(...)` |

### 3.4 Quy tắc AI phải tuân theo khi sinh hooks

1. Chỉ tạo / sửa file trong `src/features/<module>/api/`. **Không sửa** `packages/contracts`.
2. Không khai báo lại type hay schema của API. Dùng type suy ra từ contract (`InferContractRouterInputs` / `InferContractRouterOutputs`) hoặc import schema từ `@app/contract`.
3. Không dùng `fetch` / `axios`. Chỉ dùng `orpc.<module>.<procedure>.queryOptions / mutationOptions`.
4. Query key lấy từ `orpc.<module>.key()` / `orpc.<module>.<procedure>.key(...)`, không tự viết chuỗi key.
5. Mỗi mutation phải khai báo rõ invalidate key nào sau khi thành công:
   - `create`, `delete` → invalidate `orpc.task.list.key()`.
   - `update`, `toggle` → invalidate `list` + `get` của id đó (toggle có optimistic update).
6. Không gửi `userId` trong input (contract đã không có field này).
7. Xử lý lỗi theo `.errors()` của contract (ví dụ `NOT_FOUND`) bằng `isDefinedError(error)`.
8. Sau khi sinh phải chạy `pnpm build` (hoặc `tsc --noEmit`) không lỗi.

### 3.5 Schema: dùng lại hay tự viết?

| Loại | Nguồn | Ví dụ |
|------|-------|-------|
| Input / output của API | `@app/contract` | `TaskSchema`, `CreateTaskInput`, `UpdateTaskInput` |
| Form thuần giao diện | `src/features/<module>/schemas.ts` | `SignUpSchema` (có `confirmPassword`) |

Form tạo / sửa task dùng thẳng `CreateTaskInput` / `UpdateTaskInput` → validate ở frontend và backend luôn giống nhau.

## 4. Biến môi trường (`.env.example`)

| Biến | Ví dụ | Dùng ở | Mô tả |
|------|-------|--------|-------|
| `BACKEND_URL` | `http://localhost:4000` | server | đích của rewrites + gọi API từ RSC |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | client | baseURL cho better-auth client |

## 5. Gọi API và cookie session

```
Trình duyệt ──/rpc/*, /api/auth/*──▶ Next.js (localhost:3000)
                                       │ rewrites (next.config.ts)
                                       ▼
                                     Backend Express (localhost:4000)
```

- Trình duyệt chỉ gọi cùng domain với frontend → cookie session của better-auth được gửi tự động, không cần CORS.
- Server Component gọi thẳng `BACKEND_URL/rpc` và chuyển tiếp header `cookie` của request hiện tại.

## 6. Bảo vệ route

| Lớp | Ở đâu | Làm gì |
|-----|-------|--------|
| 1. Kiểm tra nhanh | `src/proxy.ts` | Có / không có cookie session → redirect. Không gọi backend. |
| 2. Kiểm tra thật | `(protected)/layout.tsx` | Gọi `auth.me` ở server; `UNAUTHORIZED` → redirect `/sign-in`. |
| 3. Khi đang dùng | `query-client.ts` | Query / mutation trả `UNAUTHORIZED` → `queryClient.clear()` + về `/sign-in`. |

Bảo mật dữ liệu thực sự nằm ở backend (lọc theo `userId`). Frontend chỉ để trải nghiệm người dùng.

## 7. Trang và luồng người dùng

| Route | Truy cập | Nội dung |
|-------|----------|----------|
| `/` | — | redirect `/tasks` |
| `/sign-up` | khách | form đăng ký |
| `/sign-in` | khách | form đăng nhập (`?redirect=`) |
| `/tasks` | đã đăng nhập | danh sách, lọc `?status=all\|active\|done`, `?page=` , form tạo |
| `/tasks/[id]` | đã đăng nhập | chi tiết, sửa, xoá; không có / của người khác → 404 |

## 8. Lưu ý với Next.js 16 của dự án

- `next.config.ts` đang bật `cacheComponents: true`: phần nào đọc `cookies()` / `headers()` (ví dụ kiểm tra session trong `(protected)/layout.tsx`) phải bọc trong `<Suspense>`.
- `middleware.ts` đã được đổi tên thành `proxy.ts`, hàm export tên là `proxy`.
- Trước khi code, đọc tài liệu đi kèm tại `node_modules/next/dist/docs/` (theo `AGENTS.md`).
