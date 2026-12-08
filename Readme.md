# Todo List App

Ứng dụng Todo có đăng ký / đăng nhập. Mỗi user chỉ được tạo, xem, sửa, xoá task của chính mình, không xem hay thao tác được task của người khác.

## Tổng quan

| Phần | Công nghệ |
|------|-----------|
| `packages/contracts` | oRPC contract + Zod: khai báo API trước, OpenAPI sinh từ contract |
| `backend/` | Express 5, oRPC, better-auth (session lưu Redis), Drizzle ORM + PostgreSQL |
| `frontend/` | Next.js 16, oRPC client + TanStack Query, better-auth client, Tailwind CSS |

Quy trình làm API: **contract → router (backend) → OpenAPI → hooks (frontend)**.

Tài liệu chi tiết:
- Backend: [tasks](backend/docs/tasks.md) · [structure](backend/docs/structure.md)
- Frontend: [tasks](frontend/docs/tasks.md) · [structure](frontend/docs/structure.md)

## Thời gian thực hiện

> Ước lượng tính bằng giờ. Điền cột **Thực tế** sau khi xong từng task; **Chênh lệch** = Thực tế − Ước lượng.

| # | Phần | Task | Ước lượng (h) | Thực tế (h) | Chênh lệch (h) | Trạng thái |
|---|------|------|:-------------:|:-----------:|:--------------:|------------|
| BE1 | Backend | Nền tảng dự án, hạ tầng & package contracts | 3 | | | Hoàn thành |
| BE2 | Backend | Database schema với Drizzle | 2 | | | Hoàn thành |
| BE3 | Backend | Xác thực (better-auth + Redis) + hạ tầng oRPC & OpenAPI | 4 | | | Chưa làm |
| BE4 | Backend | Task CRUD: contract → router → OpenAPI, phân quyền + test | 5 | | | Chưa làm |
| FE1 | Frontend | Nền tảng: contract, oRPC client, TanStack Query, auth client | 3 | | | Chưa làm |
| FE2 | Frontend | Đăng ký / đăng nhập / đăng xuất + bảo vệ route | 4 | | | Chưa làm |
| FE3 | Frontend | Danh sách & chi tiết task | 4 | | | Chưa làm |
| FE4 | Frontend | Tạo / sửa / xoá / đánh dấu hoàn thành | 5 | | | Chưa làm |
| | | **Tổng Backend** | **14** | | | |
| | | **Tổng Frontend** | **16** | | | |
| | | **Tổng cộng** | **30** | | | |
