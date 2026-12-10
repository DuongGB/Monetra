# Hướng dẫn deploy Monetra (Vercel + Neon)

Monetra cho phép người dùng tự đăng ký bằng email và xác thực qua mã gửi đến hộp thư.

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
| `GMAIL_USER` | Địa chỉ Gmail dùng để gửi mã xác thực và liên kết đặt lại mật khẩu |
| `GMAIL_APP_PASSWORD` | Mật khẩu ứng dụng gồm 16 ký tự do Google tạo cho tài khoản trên |

4. Đăng nhập tài khoản Gmail gửi mã, bật [Xác minh 2 bước](https://myaccount.google.com/signinoptions/two-step-verification), rồi vào [Mật khẩu ứng dụng](https://myaccount.google.com/apppasswords). Tạo mật khẩu tên `Monetra` và lưu ngay vào `GMAIL_APP_PASSWORD` trên Vercel. Dùng Gmail đầy đủ cho `GMAIL_USER`. Tài khoản phải hỗ trợ [Mật khẩu ứng dụng của Google](https://support.google.com/accounts/answer/185833).
5. **Settings → Git**: Production Branch = `main`.

> Không bao giờ commit các giá trị này vào Git hoặc gửi qua chat.

Để thử trên máy cá nhân, đặt `GMAIL_USER` và `GMAIL_APP_PASSWORD` trong `.env.local` ở thư mục gốc, chạy `pnpm db:migrate` cho cơ sở dữ liệu cục bộ rồi khởi động lại `pnpm dev`. Monetra kết nối đến `smtp.gmail.com` qua TLS trên cổng `465`. [SMTP trên Vercel](https://vercel.com/kb/guide/serverless-functions-and-smtp)

## 3. Deploy

Trước khi mở đăng ký trên Production, xác minh việc gửi và nhận mã trên một bản Preview được bảo vệ. Dùng cơ sở dữ liệu riêng đã chạy migration, cấu hình hai biến Gmail cho Preview và đặt `BETTER_AUTH_URL` theo URL của bản đó. Thử đăng ký bằng một hộp thư bạn kiểm soát trước khi đưa thay đổi lên Production.

1. Tạo Pull Request `dev` → `main` trên GitHub, chờ CI xanh, rồi merge.
2. Vercel tự build: kiểm tra env → `drizzle-kit migrate` → `next build`.
3. Nếu thiếu/sai biến môi trường, build dừng với dòng `Deploy aborted` và danh sách lỗi — sửa env rồi **Redeploy**.

## 4. Sau deploy lần đầu — smoke test

- [ ] Đăng ký bằng một email mới. Kiểm tra mã 6 chữ số trong hộp thư, nhập mã để vào ứng dụng, kiểm tra ví "Tiền mặt" và danh mục mặc định.
- [ ] Bấm **Gửi mã xác thực** với email đã đăng ký. Trang hiển thị thông báo tài khoản đã tồn tại và không gửi mã mới.
- [ ] Với một email khác, xác nhận mã hết hạn sau 5 phút và có thể gửi lại. Sau khi mã gửi lần thứ tư hết hạn, kiểm tra thời gian chờ 2 giờ.
- [ ] Đăng nhập bằng tài khoản đã có trước khi nâng cấp.
- [ ] Dùng **Quên mật khẩu?** với tài khoản thử nghiệm. Mở liên kết trong email, đặt mật khẩu mới và kiểm tra đăng nhập lại. Xác nhận mật khẩu cũ, phiên đăng nhập cũ và liên kết đã dùng đều không còn hiệu lực.
- [ ] Thêm / sửa / xoá một giao dịch; mở Báo cáo thấy số liệu đúng.
- [ ] Đăng nhập sai mật khẩu 6 lần trong 1 phút → bị chặn tạm thời (HTTP 429, thông báo `"Too many requests. Please try again later."`).
- [ ] Trên điện thoại: mở link → "Thêm vào màn hình chính" → mở như app.

## 5. Đăng ký tài khoản

Chia sẻ đường dẫn `/register`. Người dùng có thể đăng ký bằng địa chỉ email mà họ có quyền truy cập. Mỗi email được gửi một mã đầu tiên và có thể gửi lại tối đa ba lần. Nếu mã cuối cùng hết hạn, email đó có thể đăng ký lại sau hai giờ. Nếu email không đến, kiểm tra mục Đã gửi của Gmail, thư rác của hộp thư nhận và [giới hạn gửi của Gmail](https://support.google.com/mail/answer/22839).

### Khi thư xác thực vào mục Spam

Gmail SMTP chấp nhận thư gửi đi không có nghĩa là thư đã vào Hộp thư đến. Trên bản Preview đã cấu hình Gmail, gửi thử một mã đến mỗi hộp thư kiểm thử bạn quản lý. Ghi lại thư đến Hộp thư đến, Spam hay chưa đến.

1. Trong Gmail của người nhận, mở thư và chọn **Thêm → Hiển thị thư gốc**. Ghi kết quả SPF, DKIM và DMARC, cùng lý do Gmail hiển thị trong thư Spam nếu có. Không chia sẻ địa chỉ đầy đủ, nội dung thư hoặc mã xác thực. [Kiểm tra xác thực thư trong Gmail](https://support.google.com/mail/answer/180707)
2. Nếu xác thực lỗi, kiểm tra địa chỉ **From** có đúng với tài khoản `GMAIL_USER` đã xác thực qua SMTP hay không. Nếu dùng Google Workspace với tên miền riêng, kiểm tra cấu hình SPF, DKIM và DMARC cho tên miền gửi. [Hướng dẫn của Google cho người gửi](https://support.google.com/mail/answer/81126)
3. Nếu xác thực đạt nhưng thư vẫn vào Spam, đối chiếu lý do Gmail hiển thị và thử với một hộp thư nhận khác để phân biệt lỗi ở một hộp thư với vấn đề trên nhiều hộp thư. Đánh dấu thư kiểm thử là **Không phải thư rác** khi bạn xác nhận thư đến từ Monetra.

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
