# Frontend Tasks — Todo List App

> Mục tiêu: giao diện cho ứng dụng Todo: đăng ký / đăng nhập / đăng xuất, sau đó user CRUD task của chính mình.
>
> Stack: Next.js 16 (App Router, `cacheComponents` đang bật) · oRPC client · TanStack Query · better-auth client · Zod · Tailwind CSS 4
>
> Cấu trúc thư mục & quy ước Contract → Hooks: xem [structure.md](./structure.md)
>
> Backend tương ứng: [backend/docs/tasks.md](../../backend/docs/tasks.md)

| # | Task | Phụ thuộc |
|---|------|-----------|
| 1 | Nền tảng: kết nối contract, oRPC client, TanStack Query, auth client | Backend Task 1 |
| 2 | Đăng ký / đăng nhập / đăng xuất + bảo vệ route | FE Task 1, Backend Task 3 |
| 3 | Danh sách & chi tiết task (đọc dữ liệu) | FE Task 2, Backend Task 4 |
| 4 | Tạo / sửa / xoá / đánh dấu hoàn thành task | FE Task 3 |

**Nguyên tắc chung:**
- Frontend **không tự định nghĩa** kiểu dữ liệu hay schema của API. Mọi type và schema Zod đều import từ package `@app/contract` (`packages/contracts`).
- Không gọi `fetch` trực tiếp để lấy dữ liệu API. Gọi API qua oRPC + TanStack Query (`orpc.<module>.<procedure>.queryOptions / mutationOptions`).
- Hook gọi API của từng module được **AI sinh từ contract** (mục 3 trong [structure.md](./structure.md)).

---

## Task 1 — Nền tảng

**Mục tiêu:** Frontend import được contract từ backend, gọi được API qua oRPC + TanStack Query, có sẵn auth client.

### Việc cần làm
- [ ] Thuộc workspace gốc (đã làm ở Backend Task 1): xoá `frontend/pnpm-workspace.yaml` và `frontend/pnpm-lock.yaml`.
- [ ] Cài thêm: `@app/contract@workspace:*`, `better-auth`, `react-hook-form`, `@hookform/resolvers`.
- [ ] `next.config.ts`:
  - `transpilePackages: ["@app/contract"]`.
  - `rewrites`: `/api/auth/:path*` và `/rpc/:path*` → `BACKEND_URL`. Trình duyệt chỉ gọi cùng domain với frontend nên cookie session hoạt động mà không phải cấu hình CORS / `SameSite=None`.
- [ ] `src/config/env.ts`: validate biến môi trường bằng Zod (`BACKEND_URL` cho server, `NEXT_PUBLIC_APP_URL` cho client). Thêm `.env.example`.
- [ ] `src/lib/orpc/client.ts`: `createORPCClient` + `RPCLink`.
  - Phía trình duyệt: URL `/rpc` (qua rewrite), `credentials: "include"`.
  - Phía server (RSC): gọi thẳng `BACKEND_URL/rpc` và chuyển tiếp header `cookie` của request.
- [ ] `src/lib/orpc/query.ts`: `orpc = createTanstackQueryUtils(client)`.
- [ ] `src/lib/query/query-client.ts`: hàm tạo `QueryClient` (staleTime mặc định, retry không áp dụng cho lỗi 4xx).
- [ ] `src/lib/auth-client.ts`: `createAuthClient` của better-auth.
- [ ] `src/providers/query-provider.tsx` (+ React Query Devtools khi dev), bọc trong `src/app/layout.tsx`.
- [ ] Sửa `layout.tsx`: `lang="vi"`, metadata của ứng dụng.
- [ ] Bộ UI cơ bản trong `src/components/ui/`: `Button`, `Input`, `Textarea`, `Checkbox`, `Spinner`, `FormError` (Tailwind).

### Tiêu chí hoàn thành
- `import type { Contract } from "@app/contract"` không lỗi kiểu.
- Frontend chỉ phụ thuộc `@app/contract`, **không** phụ thuộc package `backend`.
- `pnpm dev` chạy, gọi `/rpc/...` từ trình duyệt đi qua rewrite tới backend.
- `pnpm build` và `pnpm lint` thành công.

---

## Task 2 — Đăng ký / đăng nhập / đăng xuất + bảo vệ route

**Mục tiêu:** User đăng ký, đăng nhập, đăng xuất được; chưa đăng nhập thì không vào được trang task.

### Việc cần làm
- [ ] Schema form (Zod) trong `src/features/auth/schemas.ts`:
  - `SignUpSchema`: `name`, `email`, `password` (≥ 8 ký tự), `confirmPassword` (phải khớp).
  - `SignInSchema`: `email`, `password`.
- [ ] Trang `(auth)/sign-in/page.tsx` và `(auth)/sign-up/page.tsx` dùng `react-hook-form` + `zodResolver`.
- [ ] Gọi `authClient.signUp.email` / `authClient.signIn.email`. Hiển thị lỗi từ server (email đã tồn tại, sai mật khẩu, bị rate limit).
- [ ] Thành công → chuyển tới `/tasks` (hoặc trang `?redirect=` trước đó).
- [ ] `src/features/auth/components/user-menu.tsx`: hiện tên user (`orpc.auth.me`) + nút đăng xuất. Đăng xuất → `authClient.signOut()` → `queryClient.clear()` → về `/sign-in`.
- [ ] `src/proxy.ts` (Next 16 thay `middleware.ts` bằng `proxy.ts`): kiểm tra nhanh có cookie session hay không.
  - Chưa có cookie mà vào `/tasks/*` → redirect `/sign-in?redirect=...`.
  - Có cookie mà vào `/sign-in`, `/sign-up` → redirect `/tasks`.
- [ ] Kiểm tra session thật ở server trong `(protected)/layout.tsx` (gọi `auth.me`; lỗi `UNAUTHORIZED` → redirect). Bọc trong `<Suspense>` vì `cacheComponents` đang bật.
- [ ] Xử lý toàn cục: mọi query/mutation trả `UNAUTHORIZED` (session hết hạn) → xoá cache và chuyển về `/sign-in`.

### Tiêu chí hoàn thành
- Đăng ký thành công → vào thẳng `/tasks`.
- Form sai (email sai định dạng, mật khẩu ngắn, xác nhận không khớp) → báo lỗi ngay dưới từng ô, không gửi request.
- Sai mật khẩu → hiện thông báo lỗi.
- Chưa đăng nhập vào `/tasks` → bị chuyển về `/sign-in`, đăng nhập xong quay lại đúng trang.
- Đăng xuất → không còn xem được dữ liệu cũ (cache đã xoá), bấm Back cũng không vào lại được.

---

## Task 3 — Danh sách & chi tiết task

**Mục tiêu:** User xem được danh sách task của mình, lọc và phân trang.

### Việc cần làm
- [ ] **AI sinh** `src/features/task/api/task.queries.ts` từ `packages/contracts/src/task.contract.ts`: các hook `useTaskList`, `useTask` và hàm tạo query key.
- [ ] Trang `(protected)/tasks/page.tsx`:
  - Bộ lọc: Tất cả / Chưa xong / Đã xong (`completed`).
  - Phân trang (`limit` / `offset`).
  - Trạng thái bộ lọc và trang lưu trên URL (`?status=done&page=2`) để F5 / chia sẻ link không mất.
- [ ] Component `TaskList`, `TaskItem`, `TaskFilter`, `Pagination`.
- [ ] Trang `(protected)/tasks/[id]/page.tsx`: chi tiết task. Lỗi `NOT_FOUND` → gọi `notFound()` của Next.
- [ ] Đủ các trạng thái: đang tải (skeleton), danh sách trống, lỗi (có nút thử lại).
- [ ] (Tuỳ chọn) prefetch danh sách ở server bằng `queryClient.prefetchQuery` + `HydrationBoundary` để không bị nháy khi tải trang.

### Tiêu chí hoàn thành
- Chỉ hiện task của user đang đăng nhập.
- Đổi bộ lọc / trang → URL thay đổi và dữ liệu đúng theo URL.
- Mở `/tasks/<id>` của user khác hoặc id không tồn tại → trang 404.
- `pnpm build` không có lỗi kiểu (type của dữ liệu lấy từ contract).

---

## Task 4 — Tạo / sửa / xoá / đánh dấu hoàn thành

**Mục tiêu:** User thao tác đầy đủ CRUD trên task của mình, giao diện phản hồi nhanh.

### Việc cần làm
- [ ] **AI sinh** `src/features/task/api/task.mutations.ts` từ contract: `useCreateTask`, `useUpdateTask`, `useDeleteTask`, `useToggleTask`. Mỗi hook tự `invalidateQueries` đúng key sau khi thành công.
- [ ] `TaskForm` dùng chung cho tạo và sửa: `zodResolver(CreateTaskInput)` / `zodResolver(UpdateTaskInput)` **import từ contract** (không viết lại schema).
- [ ] Tạo task: form ở đầu trang danh sách hoặc dialog.
- [ ] Sửa task: trang chi tiết có chế độ sửa.
- [ ] Đánh dấu hoàn thành: checkbox trong `TaskItem`, dùng **optimistic update** (đổi ngay trên giao diện, lỗi thì hoàn tác).
- [ ] Xoá task: hộp thoại xác nhận, xoá xong cập nhật danh sách (xoá ở trang chi tiết thì về `/tasks`).
- [ ] Thông báo (toast) thành công / thất bại. Lỗi `BAD_REQUEST` từ server → hiện vào đúng ô trong form.
- [ ] Chặn bấm nhiều lần khi đang gửi (disable nút + spinner).

### Tiêu chí hoàn thành
- Tạo / sửa / xoá / đánh dấu xong → danh sách cập nhật mà không phải tải lại trang.
- Đánh dấu hoàn thành đổi ngay; tắt backend rồi bấm → trạng thái quay lại và có thông báo lỗi.
- Title rỗng hoặc dài quá 200 ký tự → báo lỗi ngay trên form, không gửi request (cùng quy tắc với backend vì dùng chung schema).
- Thao tác lên task đã bị xoá ở tab khác → báo "Task không tồn tại" và làm mới danh sách.
- `pnpm build` và `pnpm lint` thành công.
