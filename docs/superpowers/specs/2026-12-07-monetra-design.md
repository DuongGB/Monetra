# Monetra — Thiết kế MVP

- **Ngày:** 2026-12-07
- **Trạng thái:** Chờ duyệt
- **Loại:** Dự án mới (greenfield), web app quản lý tài chính cá nhân

## 1. Mục tiêu & phạm vi

### 1.1 Mục tiêu
Monetra giúp **một người dùng** ghi lại mọi khoản chi/thu hằng ngày thật nhanh, quản lý số dư theo từng ví/tài khoản, và xem phân tích dòng tiền (cơ cấu chi theo danh mục, xu hướng, nguồn thu nhập). Dữ liệu đồng bộ giữa nhiều thiết bị (điện thoại + laptop).

### 1.2 Yêu cầu từ người dùng
1. Ghi chép chi tiêu theo danh mục (mua sắm, thể thao, cá nhân, …).
2. Phân tích tổng quan dòng chi chính và tỉ lệ % theo danh mục.
3. Quản lý nguồn tiền: **ví/tài khoản** (A), **nguồn thu nhập** (B), **chuyển tiền giữa ví** (C).
4. Web app, stack nhẹ & hiện đại, ngôn ngữ TypeScript.

### 1.3 Giả định
- Một người dùng/tài khoản, dữ liệu cá nhân hóa; không có chia sẻ/nhóm.
- Một tiền tệ duy nhất: **VND** (số nguyên, không có phần thập phân).
- Nhập liệu thủ công; không tích hợp ngân hàng.
- Múi giờ nghiệp vụ: **Asia/Ho_Chi_Minh**.
- Mobile-first; phải dùng tốt trên màn hình 360px.

### 1.4 Tiêu chí thành công
- Ghi một khoản chi trong ≤ 3 thao tác chạm / < 5 giây trên điện thoại.
- Số dư ví luôn khớp với lịch sử giao dịch sau mọi thao tác tạo/sửa/xóa.
- Báo cáo % theo danh mục chính xác, tổng = 100%, không tính giao dịch chuyển tiền.
- Người dùng không thể đọc/sửa dữ liệu của người dùng khác.

### 1.5 Ngoài phạm vi MVP
Đính kèm chứng từ, ngân sách theo danh mục, nợ/cho vay, giao dịch định kỳ, đa tiền tệ, danh mục con, offline mode, import/export CSV, đăng nhập Google (có thể bật sau).

## 2. Kiến trúc & công nghệ

### 2.1 Phương án đã chọn: Next.js fullstack (monolith)
| Mảng | Lựa chọn |
|---|---|
| Ngôn ngữ | TypeScript (`strict`) |
| Framework | Next.js (App Router, Server Components, Server Actions) |
| UI | React, Tailwind CSS, shadcn/ui, Recharts |
| Validation / DTO | Zod |
| ORM / migration | Drizzle ORM + drizzle-kit |
| Database | PostgreSQL (Neon free tier; Docker Postgres khi dev/test) |
| Auth | Better Auth — email + mật khẩu |
| Test | Vitest (unit + integration với Postgres thật), Playwright (E2E) |
| Tooling | pnpm, ESLint, Prettier, GitHub Actions |
| Hosting | Vercel + Neon; PWA (manifest + icon) để cài lên điện thoại |

**Phương án đã cân nhắc và loại:**
- *Vite SPA + Supabase:* nhanh nhất nhưng logic nghiệp vụ dồn vào SQL/RPC hoặc client, khó test, lock-in cao.
- *Vite SPA + API Hono/Fastify riêng:* tách lớp rõ nhưng 2 project, 2 lần deploy, CORS và auth cross-origin — quá mức cần thiết cho app cá nhân.

### 2.2 Cấu trúc thư mục
```
src/
  app/                       # routes, layouts, error.tsx, not-found.tsx
    (auth)/login, (auth)/register
    (app)/page.tsx           # dashboard
    (app)/transactions, wallets, categories, reports
  features/
    <feature>/               # transactions | wallets | categories | reports
      actions.ts             # Server Actions (≈ Controller)
      service.ts             # business logic
      repository.ts          # Drizzle queries, luôn scope theo userId
      schema.ts              # Zod DTO input/output
      components/            # UI của feature
  db/                        # Drizzle schema, migrations, seed
  lib/                       # auth, money, date, result helpers
```

### 2.3 Quy tắc phân lớp
- **Action:** lấy `userId` từ session phía server, gọi service, map kết quả/lỗi sang `ActionResult`, revalidate. Không chứa business logic.
- **Service:** nhận input `unknown`, parse bằng Zod schema (DTO) ngay ở đầu hàm — để validation được test cùng service; chứa toàn bộ quy tắc nghiệp vụ và kiểm tra quyền sở hữu (ví/danh mục tham chiếu phải thuộc `userId`). Không biết về HTTP/form.
- **Repository:** chỉ truy cập DB; mọi query có điều kiện `user_id = $userId`. Trả về DTO, không trả entity thô ra ngoài.
- UI không import repository. Client Components không import code server.
- **Không bao giờ** nhận `userId` từ client.

## 3. Mô hình dữ liệu

Bảng auth (`user`, `session`, `account`, `verification`) do Better Auth quản lý. Bảng nghiệp vụ:

### 3.1 `wallets`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | text | FK → user, NOT NULL |
| `name` | varchar(50) | NOT NULL, unique theo (`user_id`, `name`) với ví chưa lưu trữ |
| `type` | enum `cash \| bank \| ewallet \| credit_card` | NOT NULL |
| `opening_balance` | bigint | NOT NULL, default 0, được phép âm |
| `archived_at` | timestamptz | NULL = đang dùng |
| `created_at`, `updated_at` | timestamptz | NOT NULL |

### 3.2 `categories`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | text | FK → user, NOT NULL |
| `name` | varchar(50) | NOT NULL, unique theo (`user_id`, `kind`, `name`) với danh mục chưa lưu trữ |
| `kind` | enum `expense \| income` | NOT NULL |
| `icon` | varchar(50) | NOT NULL (tên icon lucide) |
| `color` | varchar(7) | NOT NULL, hex `#RRGGBB` |
| `archived_at` | timestamptz | NULL = đang dùng |
| `created_at`, `updated_at` | timestamptz | NOT NULL |

Danh mục `kind = income` chính là **nguồn thu nhập**.

**Seed khi đăng ký:**
- Chi: Ăn uống, Mua sắm, Thể thao, Cá nhân, Di chuyển, Nhà cửa, Giải trí, Sức khỏe, Giáo dục, Khác.
- Thu: Lương, Freelance, Thưởng, Đầu tư, Khác.
- Một ví mặc định: "Tiền mặt" (`cash`, số dư đầu 0).

### 3.3 `transactions`
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | text | FK → user, NOT NULL |
| `type` | enum `expense \| income \| transfer` | NOT NULL |
| `amount` | bigint | NOT NULL, CHECK `amount > 0`, ≤ 999.999.999.999 |
| `wallet_id` | uuid | FK → wallets, NOT NULL |
| `to_wallet_id` | uuid | FK → wallets, NULL |
| `category_id` | uuid | FK → categories, NULL |
| `occurred_at` | timestamptz | NOT NULL |
| `note` | varchar(255) | NULL |
| `created_at`, `updated_at` | timestamptz | NOT NULL |

**CHECK constraints:**
- `type = 'transfer'` ⇔ `to_wallet_id IS NOT NULL AND category_id IS NULL AND to_wallet_id <> wallet_id`.
- `type IN ('expense','income')` ⇔ `category_id IS NOT NULL AND to_wallet_id IS NULL`.

**Quy tắc ở service (không biểu diễn được bằng CHECK):**
- `category.kind` phải khớp `transaction.type` (chi ↔ expense, thu ↔ income).
- Ví, ví đích, danh mục phải thuộc cùng `user_id`.
- Không cho tạo giao dịch mới vào ví/danh mục đã lưu trữ; giao dịch cũ vẫn giữ nguyên.

**Index:** `(user_id, occurred_at DESC)`, `(user_id, category_id, occurred_at)`, `(wallet_id)`, `(to_wallet_id)`.

### 3.4 Số dư ví (tính khi đọc)
```
balance = opening_balance
        + Σ amount (income,   wallet_id = w)
        − Σ amount (expense,  wallet_id = w)
        − Σ amount (transfer, wallet_id = w)
        + Σ amount (transfer, to_wallet_id = w)
```
Không lưu cột số dư để tránh lệch khi sửa/xóa giao dịch. Một lần chuyển tiền = **một dòng**, nên luôn trọn vẹn (atomic) mà không cần transaction nhiều câu lệnh. Nếu sau này hiệu năng không đủ mới cân nhắc cache/denormalize.

### 3.5 Xóa
- Giao dịch: xóa cứng (có hộp thoại xác nhận).
- Ví/danh mục: nếu còn giao dịch tham chiếu → chỉ cho **lưu trữ** (`archived_at`); xóa cứng chỉ khi chưa có giao dịch nào.

## 4. Tính năng & màn hình

| Route | Chức năng |
|---|---|
| `/register`, `/login` | Đăng ký/đăng nhập email + mật khẩu (≥ 8 ký tự); đăng ký xong seed dữ liệu mặc định |
| `/` Dashboard | Tổng số dư mọi ví đang dùng; thu/chi/chênh lệch tháng này; donut chi theo danh mục tháng này; 5 giao dịch gần nhất |
| `/transactions` | Danh sách nhóm theo ngày, hiện tổng ngày; lọc theo tháng, ví, danh mục, loại; cursor pagination (50/trang); sửa/xóa |
| Form giao dịch (sheet/dialog) | Tab Chi / Thu / Chuyển; mặc định ví dùng gần nhất và thời điểm hiện tại; ô tiền hiểu `50k`, `1.2tr`, `1,500,000` |
| `/wallets` | Danh sách ví + số dư hiện tại; thêm/sửa/lưu trữ |
| `/categories` | Quản lý danh mục chi/thu: tên, icon, màu; thêm/sửa/lưu trữ |
| `/reports` | Xem mục 5 |

**Điều hướng:** bottom nav trên mobile (Dashboard, Giao dịch, Báo cáo, Ví) + nút "+" nổi; sidebar trên desktop. Cài đặt danh mục vào từ trang Ví/menu.

**Trạng thái UI bắt buộc trên mọi màn hình:** loading (skeleton), error (thông báo + thử lại), empty (gợi ý tạo mới), success.

**Định dạng:** tiền hiển thị `1.250.000 ₫`; ngày `dd/MM/yyyy`; giao diện tiếng Việt.

**Accessibility:** HTML ngữ nghĩa, label cho mọi input, điều hướng bàn phím, biểu đồ có bảng số liệu thay thế, độ tương phản đạt WCAG AA.

## 5. Báo cáo & phân tích

**Bộ lọc:** tháng này (mặc định), tháng trước, 3 tháng, 6 tháng, năm nay, khoảng tùy chọn; lọc theo ví (mặc định tất cả).

**Khối nội dung:**
1. **Tổng quan:** tổng thu, tổng chi, chênh lệch, tỉ lệ tiết kiệm = (thu − chi) / thu (hiện "—" nếu thu = 0). Mỗi chỉ số kèm % thay đổi so với kỳ liền trước có cùng độ dài (hiện "—" nếu kỳ trước = 0). Với preset theo tháng/năm, "kỳ liền trước" là cùng số tháng lịch ngay trước (tháng này → tháng trước, 3 tháng → 3 tháng trước đó, năm nay → năm trước); với khoảng tùy chọn là khoảng cùng số ngày ngay trước.
2. **Cơ cấu chi theo danh mục:** donut + bảng xếp hạng (số tiền, % tổng chi, số giao dịch). Danh mục < 3% gộp thành "Khác" trên biểu đồ (bảng vẫn hiện đủ). Bấm vào danh mục → `/transactions` đã lọc sẵn.
3. **Dòng chi chính:** top 5 danh mục, top 5 giao dịch chi lớn nhất.
4. **Xu hướng:** cột thu/chi; chia theo ngày nếu kỳ ≤ 92 ngày, theo tháng nếu dài hơn.
5. **Nguồn thu nhập:** % đóng góp theo từng danh mục thu.

**Quy tắc tính:**
- Giao dịch `transfer` **không** tính vào thu/chi.
- Tổng hợp bằng SQL (`SUM`, `COUNT`, `GROUP BY category_id`, `date_trunc(... AT TIME ZONE 'Asia/Ho_Chi_Minh')`); server chỉ trả dữ liệu đã tổng hợp.
- Ranh giới kỳ tính theo múi giờ Asia/Ho_Chi_Minh, khoảng nửa mở `[start, end)`.
- % làm tròn 1 chữ số thập phân; phần chênh do làm tròn được cộng vào dòng lớn nhất để tổng = 100,0%.

## 6. Xử lý lỗi

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fieldErrors?: Record<string, string[]> } };
type ErrorCode = 'VALIDATION' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL';
```
- `VALIDATION`: lỗi Zod/nghiệp vụ → hiển thị theo từng field.
- `UNAUTHORIZED`: không có session → chuyển hướng `/login`.
- `NOT_FOUND`: tài nguyên không tồn tại **hoặc** không thuộc người dùng (cố ý không phân biệt).
- `CONFLICT`: ví dụ xóa ví/danh mục còn giao dịch, trùng tên.
- `INTERNAL`: lỗi không lường trước; log chi tiết ở server, client chỉ nhận thông báo chung.
- Lỗi render: `error.tsx`, `not-found.tsx` theo route segment.
- Form: disable nút submit khi đang gửi; toast báo kết quả; `revalidatePath` sau khi thay đổi dữ liệu.
- Bảo vệ route: `proxy.ts` (Next.js 16 thay cho `middleware.ts`) chuyển hướng người chưa có session cookie; mỗi page/action vẫn tự kiểm tra session thật (không chỉ dựa vào proxy).

## 7. Testing

| Tầng | Công cụ | Phạm vi |
|---|---|---|
| Unit | Vitest | parse/format tiền, tính % + bù làm tròn, tính khoảng kỳ theo múi giờ, so sánh kỳ trước, Zod schema |
| Integration | Vitest + Postgres thật (Docker) | công thức số dư, transfer không tính vào báo cáo, cô lập dữ liệu giữa 2 user, ràng buộc category/type, lưu trữ vs xóa, truy vấn báo cáo |
| E2E | Playwright | đăng ký → tạo ví → thêm chi/thu/chuyển → kiểm tra số dư, dashboard, báo cáo |

- TDD cho `lib/` và tầng service.
- CI (GitHub Actions): `lint` → `typecheck` → unit + integration (service container Postgres) → `build`. E2E chạy cục bộ hoặc job riêng.

## 8. Cấu hình & triển khai
- Biến môi trường: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`; có `.env.example`, không commit `.env*`.
- Migration bằng `drizzle-kit generate` + `migrate`; không sửa migration đã áp dụng.
- Deploy Vercel + Neon chỉ khi người dùng đồng ý.

## 9. Lộ trình sau MVP (tham khảo)
Ngân sách theo danh mục + cảnh báo → giao dịch định kỳ → đính kèm chứng từ → nợ/cho vay → import/export CSV → danh mục con → đăng nhập Google.
