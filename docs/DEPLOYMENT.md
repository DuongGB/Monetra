# Hướng dẫn deploy Monetra (Vercel + Neon)

Dành cho: bạn + vài người thân. Chi phí: 0đ (free tier).

## 1. Tạo database trên Neon

1. Đăng ký https://neon.tech → **New Project**.
2. Region: **AWS Asia Pacific (Singapore) — aws-ap-southeast-1**. Postgres 16+.
3. Vào **Connect** và copy 2 chuỗi kết nối:
   - **Pooled connection** (host có `-pooler`) → dùng cho `DATABASE_URL`.
   - Tắt "Connection pooling" để lấy **Direct connection** → dùng cho `DATABASE_URL_UNPOOLED`.

## 2. Tạo project trên Vercel

1. Đăng nhập https://vercel.com bằng GitHub → **Add New → Project** → import `DuongGB/Monetra`.
2. Framework: Next.js (tự nhận). Build command lấy từ `vercel.json` — không cần sửa.
3. **Settings → Environment Variables**, scope **Production**, thêm:

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | Chuỗi Pooled từ Neon |
| `DATABASE_URL_UNPOOLED` | Chuỗi Direct từ Neon |
| `BETTER_AUTH_SECRET` | Chạy `openssl rand -base64 32` (hoặc PowerShell: `$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)`) |
| `BETTER_AUTH_URL` | `https://<tên-project>.vercel.app` (không có `/` ở cuối) |
| `ALLOWED_EMAILS` | `ban@gmail.com,nguoithan@gmail.com` |

4. **Settings → Git**: Production Branch = `main`.

> Không bao giờ commit các giá trị này vào Git hoặc gửi qua chat.

## 3. Deploy

1. Tạo Pull Request `dev` → `main` trên GitHub, chờ CI xanh, rồi merge.
2. Vercel tự build: kiểm tra env → `drizzle-kit migrate` → `next build`.
3. Nếu thiếu/sai biến môi trường, build dừng với dòng `Deploy aborted` và danh sách lỗi — sửa env rồi **Redeploy**.

## 4. Sau deploy lần đầu — smoke test

- [ ] Đăng ký bằng email **không** có trong whitelist → thấy "Email này không được phép đăng ký."
- [ ] Đăng ký bằng email trong whitelist → vào được app, có ví "Tiền mặt" và danh mục mặc định.
- [ ] Thêm / sửa / xoá một giao dịch; mở Báo cáo thấy số liệu đúng.
- [ ] Đăng nhập sai mật khẩu 6 lần trong 1 phút → bị chặn tạm thời (HTTP 429, thông báo `"Too many requests. Please try again later."`).
- [ ] Trên điện thoại: mở link → "Thêm vào màn hình chính" → mở như app.

## 5. Thêm người dùng

Vercel → Settings → Environment Variables → sửa `ALLOWED_EMAILS` → **Deployments → Redeploy** bản mới nhất. Người đó vào `/register` để tạo tài khoản. (Lưu ý: xoá email khỏi `ALLOWED_EMAILS` chỉ chặn đăng ký mới qua `/register`, không khoá tài khoản hoặc phiên đăng nhập đang tồn tại.)

## 6. Backup & restore

Neon có khôi phục theo thời điểm trong cửa sổ ngắn của free tier. Nên backup thủ công **hằng tuần** (cần cài PostgreSQL client tools):

    pg_dump "<DATABASE_URL_UNPOOLED>" --format=custom --file "monetra-YYYY-MM-DD.dump"

Khôi phục vào một database trống:

    pg_restore --clean --if-exists --no-owner --dbname "<DATABASE_URL_UNPOOLED>" "monetra-YYYY-MM-DD.dump"

Lưu file backup ở nơi an toàn (ổ cá nhân/cloud riêng) — nó chứa toàn bộ dữ liệu tài chính.

## 7. Xử lý sự cố

- **Xem log:** Vercel → Project → **Logs**.
- **Bản deploy mới lỗi:** Vercel → Deployments → chọn bản trước → **Instant Rollback**. Lưu ý rollback chỉ đưa *code* về, *không* hoàn tác migration — vì vậy mọi migration phải là thêm mới (không xoá/đổi tên cột).
- **Lỗi "prepared statement does not exist":** `DATABASE_URL` phải là chuỗi pooled và app chạy production (đã cấu hình `prepare: false`).
- **Request đầu tiên chậm ~1 giây:** Neon free tự ngủ sau ~5 phút không dùng — bình thường.
