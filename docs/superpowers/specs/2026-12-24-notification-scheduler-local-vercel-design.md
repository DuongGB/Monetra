# Thiết kế: Kích hoạt thông báo tổng kết hằng ngày trên Local và Vercel (Miễn phí)

- **Ngày:** 2026-12-24
- **Quy mô:** Thay đổi nhỏ (Small change)
- **Phạm vi:** Cấu hình lịch chạy Vercel Schedules (`vercel.json`), bộ kích hoạt dev trên local (`src/instrumentation.ts` + `src/features/notifications/dev-scheduler.ts`), route `/api/cron/daily-summary`, và tài liệu vận hành (`docs/daily-summary-notifications.md`, `.env.example`)

## 1. Mục tiêu & Lý do (Intent & Why)
Hiện tại đến giờ hẹn tổng kết hằng ngày, người dùng không nhận được thông báo trên web app ở cả **local** lẫn **Vercel production** vì:
- Trên **local (`pnpm dev`)**: không có bất kỳ tiến trình nào gọi `runDailySummaryBatch()` khi tới giờ.
- Trên **Vercel**: `vercel.json` chưa khai báo lịch chạy (trước đây kỳ vọng người dùng tự cấu hình dịch vụ ngoài `cron-job.org`).

Mục tiêu là làm cho thông báo hẹn giờ hoạt động tự động trên cả **local** và **Vercel Hobby** với **chi phí 0 đồng**, tận dụng **Vercel Schedules (beta)**.

## 2. Mục tiêu, Không thuộc phạm vi & Chống mục tiêu
- **Goals:**
  - Trên **Vercel Hobby (Production, \$0)**: tự động kích hoạt `/api/cron/daily-summary` mỗi 15 phút (`*/15 * * * *`) qua Vercel Schedules (`vercel.json`), giữ mức sử dụng ~2.880 lượt/tháng (dưới hạn mức 5.000 lượt/tháng của gói Hobby).
  - Trên **Local (`pnpm dev`, \$0)**: tự động chạy `runDailySummaryBatch()` định kỳ mỗi 30 giây trong Node.js dev server để nhận Web Push đúng từng phút mà không cần mở thêm terminal hay script phụ.
  - Có thể tắt dev scheduler qua biến môi trường (`NOTIFICATION_DEV_SCHEDULER=false`) khi cần (ví dụ khi chạy test hoặc không muốn poller chạy ngầm).
  - Cập nhật tài liệu [daily-summary-notifications.md](../../../docs/daily-summary-notifications.md) và `.env.example` phản ánh đúng cơ chế Vercel Schedules (Hobby 15 phút / Pro 1 phút) và dev scheduler.
- **Non-goals:**
  - Không thay đổi logic tính tổng kết, cửa sổ gửi 1 giờ, retry, hay database schema hiện tại (`notification_settings`, `notification_occurrences`, `notification_deliveries`).
  - Không thêm external cron service bắt buộc hay nâng cấp lên Vercel Pro.
  - Không thay đổi luồng mobile Expo push.
- **Anti-goals:**
  - Dev scheduler chạy nhầm trên production / preview / Edge runtime hoặc trong Vitest/test environment.
  - Rò rỉ nhiều `setInterval` chồng chéo sau mỗi lần Next.js HMR reload, hoặc gọi chồng `runDailySummaryBatch()` khi lượt trước chưa xong.
  - Ghi log chứa bí mật (`CRON_SECRET`, VAPID private key, endpoint/token, hay số tiền người dùng).

## 3. Ràng buộc kỹ thuật (Constraints)
- **Vercel Schedules (Hobby):** tần suất dày nhất là `*/15 * * * *`, jitter cố định 15 phút, tối đa 5.000 runs/tháng; cần giữ trong hạn mức này và không đặt `jitter` tùy chỉnh (Hobby sẽ từ chối).
- **Xác thực Vercel Schedules:** với HTTP `path` target, Vercel tự đính kèm `Authorization: Bearer <CRON_SECRET>` lấy tại thời điểm build/deploy; mặc định Schedules gọi `POST`, cần khai báo rõ `"requestMethod": "GET"` (hoặc hỗ trợ cả `GET`/`POST` ở route).
- **Cửa sổ gửi của Monetra:** `occurrence-repository.ts` có cửa sổ 1 giờ `[scheduled_at, scheduled_at + 1h)`, nên độ trễ 0–15 phút của Vercel Hobby vẫn đảm bảo không bỏ lỡ thông báo.
- **Next.js 16:** `src/instrumentation.ts` export `register()`, chạy 1 lần khi server khởi động; phải kiểm tra `process.env.NEXT_RUNTIME === 'nodejs'` và `process.env.NODE_ENV === 'development'`.

## 4. Các hướng tiếp cận đã cân nhắc (Approaches)
1. **Phương án A — Vercel Schedules `*/15 * * * *` (`vercel.json`) + Dev Auto-Poller qua `src/instrumentation.ts` (Đã chọn):**
   - *Đánh đổi:* Hoàn toàn miễn phí, 100% native trong repo, chạy `pnpm dev` là local tự gửi đúng phút. Trên Vercel Hobby có độ trễ 0–15 phút do jitter 15 phút.
2. **Phương án B — Vercel Schedules `*/15 * * * *` + Script CLI chạy tay riêng trên local (`pnpm notifications:dev`):**
   - *Đánh đổi:* Tách khỏi lifecycle Next.js dev server, nhưng mỗi lần dev phải nhớ mở thêm một terminal riêng; dễ quên dẫn đến vẫn không thấy thông báo.
3. **Phương án C — External Cron (`cron-job.org` mỗi 1 phút) cho Vercel + Dev Auto-Poller cho local:**
   - *Đánh đổi:* Đúng từng phút trên production và vẫn miễn phí, nhưng phải cấu hình và duy trì tài khoản/job ở dịch vụ bên thứ ba.

**Lý do chọn Phương án A:** Đạt cả hai mục tiêu miễn phí (0 đồng) và hoạt động liền mạch trên cả local lẫn Vercel mà không phụ thuộc bên thứ ba.

## 5. Thiết kế chi tiết (Các phần đã chốt)
- **Vercel Production (`vercel.json`):**
  - Thêm block `schedules`:
    ```json
    "schedules": {
      "daily-summary": {
        "schedule": "*/15 * * * *",
        "path": "/api/cron/daily-summary",
        "requestMethod": "GET"
      }
    }
    ```
  - Giữ nguyên xác thực `CRON_SECRET` bằng `timingSafeEqual` trong `src/app/api/cron/daily-summary/route.ts`.
  - Lưu ý vận hành: Trên Vercel Project Settings phải cấu hình sẵn `CRON_SECRET`, `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT` và tạo deployment mới để Vercel bind `CRON_SECRET` vào schedule.
- **Local Dev Scheduler (`src/features/notifications/dev-scheduler.ts` & `src/instrumentation.ts`):**
  - `src/instrumentation.ts`: trong `register()`, chỉ khi `process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'development'` thì dynamic-import và gọi `startDevNotificationScheduler()`.
  - `dev-scheduler.ts`:
    - Không chạy nếu `process.env.NOTIFICATION_DEV_SCHEDULER === 'false'` hoặc đang chạy test (`process.env.VITEST`).
    - Dùng singleton guard trên `globalThis` để không tạo nhiều timer khi HMR reload.
    - Chạy chu kỳ **30 giây** (`.unref()` để không chặn thoát process), có cờ `inFlight` chống chạy chồng nếu lượt trước chưa kết thúc.
    - Bắt lỗi an toàn (`try/catch`), chỉ log thông báo lỗi ngắn gọn ở mức `console.warn` trong dev (không log dữ liệu nhạy cảm), để DB tạm tắt hay thiếu env không làm crash dev server.
- **Tài liệu & Env (`.env.example`, `docs/daily-summary-notifications.md`):**
  - Cập nhật phần scheduler để ghi rõ Vercel Schedules (`*/15 * * * *` trên Hobby, có thể chỉnh `* * * * *` nếu dùng Pro hoặc dùng external cron nếu cần đúng từng phút) và mô tả dev scheduler tự động trên local + cờ `NOTIFICATION_DEV_SCHEDULER=false`.

## 6. Phần để người triển khai quyết định (Left to the builder)
- Có chạy một tick đầu tiên sau delay ngắn (ví dụ 5s) hay chờ hết interval 30s đầu tiên.
- Có export thêm `POST` trỏ chung handler với `GET` trong `src/app/api/cron/daily-summary/route.ts` để phòng trường hợp người dùng trigger thủ công bằng POST trên Vercel Dashboard hay không.
- Cấu trúc chi tiết các unit test cho `dev-scheduler.ts` (guard `NODE_ENV`, opt-out flag, singleton HMR, in-flight overlap, error resilience) và test kiểm tra cấu hình `vercel.json`.
