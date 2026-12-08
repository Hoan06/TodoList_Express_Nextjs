# Báo cáo review Task 1 (Backend: nền tảng, hạ tầng, package contracts)

**Kết luận: đạt có điều kiện.** Cấu trúc đúng với `structure.md`, `typecheck` và `build` pass, và env validation chạy đúng. Chưa xác nhận được tiêu chí `GET /health` trả 200 trên máy của tác giả. Có 3 điểm nên sửa trước khi merge (mục 3).

Người review không sửa file nào trong source. Lệnh `pnpm build` chỉ tạo lại `backend/dist/`, thư mục này đã nằm trong `.gitignore`.

## 1. Đối chiếu tiêu chí hoàn thành

| Tiêu chí | Kết quả | Bằng chứng |
|---|---|---|
| `pnpm install` một lần ở root, backend import được `@app/contract` | Đạt | `pnpm install --frozen-lockfile` pass. Symlink `backend/node_modules/@app/contract` trỏ đúng. `import { contract } from "@app/contract"` chạy được qua tsx. |
| `pnpm typecheck` và `pnpm build` | Đạt | Cả backend và `@app/contract` đều pass. `dist/index.js` có 3.72 KB. |
| Thiếu hoặc sai biến môi trường thì không khởi động và báo rõ biến nào sai | Đạt | Thiếu hết hoặc sai hết đều ra danh sách từng biến kèm lý do, exit code 1. |
| `docker compose up -d` rồi `pnpm dev` | Chưa kiểm chứng | Docker Desktop trên máy không chạy (không kết nối được `dockerDesktopLinuxEngine`). |
| `GET /health` trả `200 { db: "ok", redis: "ok" }` | Chưa kiểm chứng | Xem mục 2. |

CORS đúng yêu cầu: origin là `FRONTEND_URL` và có `credentials: true`. `/health` trả 503 khi DB hoặc Redis lỗi, cách này đúng cho health check.

## 2. Vấn đề môi trường cần xử lý

Với `backend/.env` hiện tại, `/health` trả `{"db":"error","redis":"ok"}` (HTTP 503). Cổng 5432 đang mở, nhưng Postgres ở đó từ chối đăng nhập (`28P01 password authentication failed for user "postgres"`). Docker không chạy, nên có thể một Postgres khác đang chiếm cổng 5432. Cần bật Docker (hoặc tắt Postgres cũ), chạy `docker compose up -d`, rồi kiểm tra lại `/health`.

## 3. Cần sửa trước khi merge (A)

**A1. Error handler biến lỗi của client thành 500.**
- Gửi JSON hỏng tới server nhận `HTTP 500 INTERNAL_SERVER_ERROR`. Lẽ ra phải là 400.
- `error-handler.ts` luôn trả 500. Nó bỏ qua `error.status` / `error.statusCode` mà `body-parser` gắn vào (400 JSON sai, 413 body quá lớn).
- Ở môi trường dev, nó còn trả thẳng `error.message` ra client.
- Cách sửa: đọc `status`/`statusCode` nếu nằm trong khoảng 400–499 và trả đúng mã đó. Lỗi 5xx thì giữ message chung.

**A2. `pg.Pool` không có listener cho sự kiện `error`** (`db/client.ts`).
- Khi Postgres restart hoặc mất kết nối với client đang rảnh, Pool phát `error`. Không có listener thì process bị crash.
- Cách sửa: thêm `pool.on("error", ...)` để log lỗi. Nên thêm `connectionTimeoutMillis`, vì nếu không `/health` có thể treo vô hạn khi DB không phản hồi. Đã thấy `/health` mất 1.7 giây khi Redis chết, và với DB thì không có giới hạn nào.

**A3. `.env.example` có `BETTER_AUTH_SECRET` giả dài hơn 32 ký tự.**
- Chuỗi mẫu `change-me-to-a-random-string-at-least-32-chars` có 46 ký tự nên qua được validation. Ai copy nguyên file mẫu sẽ chạy với secret công khai, kể cả ở production.
- Cách sửa: để giá trị mẫu rỗng hoặc ngắn hơn 32 ký tự, để người dùng buộc phải đổi. Hoặc trong `env.ts`, nếu `NODE_ENV=production` thì từ chối giá trị chứa `change-me`.

## 4. Nên sửa (B)

- **B1. Log lỗi Redis không có nội dung.** Khi Redis chết, log in lặp `[redis] error: ` với message rỗng, vì lỗi kết nối là `AggregateError`. Hãy in `error.name`/`error.code` khi message rỗng, và nên giới hạn tần suất log.
- **B2. `FRONTEND_URL` có dấu `/` ở cuối.** Ví dụ `http://localhost:3000/` qua được validation. Theo cách thư viện `cors` so khớp origin (chưa chạy thử), nó sẽ không khớp header `Origin` của trình duyệt. Hãy dùng `z.url()` rồi lấy `new URL(v).origin`, hoặc từ chối nếu có path. `PORT` cũng chưa giới hạn tối đa 65535.
- **B3. `db = drizzle(pool)` chưa truyền `{ schema }`.** `structure.md` ghi `drizzle(pool, { schema })`. Với Task 1 thì chấp nhận được, nhưng Task 2/3 bắt buộc phải thêm (adapter của better-auth và relational queries cần schema).
- **B4. `express.json()` đang đứng trước mọi route.** Task 3 phải chuyển nó xuống sau `/api/auth`, `/rpc` và `/api/v1`, nếu không better-auth và oRPC sẽ hỏng. Comment trong `app.ts` đã ghi chú việc này. Nên đưa việc đó vào checklist Task 3.
- **B5. Phạm vi.** `.github/workflows/ci-cd.yml` không có trong `tasks.md`, nên thuộc phần làm thêm.
  - Tên file là `ci-cd.yml` nhưng workflow chỉ là CI, comment cũng ghi "không có CD". Nên đổi tên thành `ci.yml`.
  - `pnpm/action-setup@v4` đang có `version: 12.26.0` trong khi root `package.json` cũng có `packageManager: pnpm@12.26.0`. Một số bản của action này báo lỗi khi cấu hình pnpm hai nơi. Nên bỏ `version` và để action đọc từ `packageManager`.
  - Bước smoke test: nếu `curl` không bao giờ thành công, `cat /tmp/health.json` sẽ lỗi khó hiểu. Nên fail rõ ràng sau vòng lặp.
  - Chưa chạy được workflow này. Chỉ xác nhận `--frozen-lockfile` và `frontend lint` pass ở local. Bước `build frontend` chưa chạy.

## 5. Nit (C)

- **C1.** Express vẫn gửi header `X-Powered-By: Express`. Nên thêm `app.disable("x-powered-by")`.
- **C2.** `docker-compose.yml` mở cổng ra mọi interface. Nên đổi thành `127.0.0.1:5432:5432` và `127.0.0.1:6379:6379`. Mật khẩu `postgres` cứng là chấp nhận được cho dev.
- **C3.** Nhiều file không có newline cuối (`package.json`, `tsconfig.json`, `.env.example`, các file `src/`). Git cũng cảnh báo đổi LF sang CRLF. Nên thêm `.gitattributes` với `* text=auto eol=lf`.
- **C4.** Root `typecheck` chỉ chạy backend. Nên đổi thành `pnpm -r --if-present typecheck` để gồm cả `@app/contract`.
- **C5.** `packages/contracts/package.json` khai báo `exports["./openapi"]` và script `openapi:generate`, nhưng `src/openapi.ts` và `scripts/generate-openapi.ts` chưa tồn tại. Nên chạy `pnpm openapi:generate` hiện báo lỗi. Việc này đúng theo `tasks.md` (hai file đó thuộc Task 3), nhưng nên ghi chú để người khác không hiểu nhầm là lỗi.
- **C6.** `tsconfig.json` đang có `sourceMap: true` kèm `noEmit: true`, nên tùy chọn này vô nghĩa.
- **C7.** `Readme.md` đã đánh dấu BE1 là "Hoàn thành" nhưng cột "Thực tế (h)" và "Chênh lệch" còn trống.

## 6. Việc cần làm tiếp

1. Bật Docker và chạy `docker compose up -d`, sau đó kiểm tra `/health` trả 200.
2. Sửa A1, A2, A3 rồi kiểm tra lại bằng cách gửi JSON hỏng (phải ra 400) và tắt Postgres lúc server đang chạy (process không được crash).
3. Chọn các mục B và C cần làm.
4. Khi mọi thứ ổn, commit. Hiện toàn bộ Task 1 vẫn chưa được commit (đang là untracked/modified).
