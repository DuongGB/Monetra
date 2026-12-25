# Thiết kế: Tìm kiếm giao dịch theo ghi chú và lọc theo khoảng tiền

- **Ngày:** 2026-12-23
- **Quy mô:** Thay đổi nhỏ (Small change)
- **Phạm vi:** Trang web `/transactions` và tầng query giao dịch dùng chung (`schema`, `repository`, `service`, `actions`)

## 1. Mục tiêu & Lý do (Intent & Why)
Người dùng cần tìm lại nhanh các giao dịch cụ thể trên trang `/transactions` bằng cách gõ từ khóa khớp với ghi chú (`note`) và lọc theo một ngưỡng hoặc khoảng số tiền bất kỳ (ví dụ `≥ 500.000 ₫` hoặc trong khoảng `200k – 2tr`), kết hợp đồng thời với các bộ lọc hiện có (tháng, ví, danh mục, loại giao dịch).

## 2. Mục tiêu, Không thuộc phạm vi & Chống mục tiêu
- **Goals:**
  - Tìm kiếm giao dịch theo `transactions.note` không phân biệt hoa/thường và **hỗ trợ cả tiếng Việt có dấu lẫn không dấu** (ví dụ gõ `ca phe` hay `cà phê` đều khớp `Cà phê`, gõ `dien` khớp `Tiền điện`, kể cả `đ`/`Đ`).
  - Lọc giao dịch theo khoảng số tiền **Từ – Đến** (`minAmount` / `maxAmount`, tính cả mốc biên `≥` và `≤`), hỗ trợ nhập số thường và viết tắt kiểu Việt (`500000`, `500.000`, `500k`, `1.5tr`) qua `parseVndInput`.
  - Kết hợp đầy đủ với bộ lọc `month`, `walletId`, `categoryId`, `type` và hoạt động chính xác với phân trang cursor ("Tải thêm").
  - Giữ trạng thái bộ lọc trên URL (`searchParams`) để reload/chia sẻ link không mất lọc, và nút "Xóa bộ lọc" xóa sạch cả 3 tiêu chí mới.
- **Non-goals:**
  - Chưa mở rộng sang Mobile API (`/api/mobile/v1/transactions`).
  - Chưa tìm kiếm theo tên danh mục hoặc tên ví.
  - Chưa thêm `pg_trgm` GIN index (có thể bổ sung sau nếu dữ liệu từng người dùng tăng lớn).
- **Anti-goals:**
  - Mất focus ô tìm kiếm/nhập tiền khi URL cập nhật trong lúc người dùng đang gõ.
  - Lọc phía client làm sót giao dịch cũ chưa bấm "Tải thêm".
  - Để lọt ký tự wildcard SQL (`%`, `_`, `\`) khi người dùng gõ vào ô tìm kiếm.

## 3. Ràng buộc kỹ thuật (Constraints)
- `transactions.note` có kiểu `varchar(255)`, cho phép `NULL`.
- `transactions.amount` là `bigint` (số nguyên VND dương, `1..MAX_AMOUNT`).
- Phải tuân thủ tách lớp hiện có của dự án: `page.tsx` / `actions.ts` → `service.ts` → `repository.ts` với validation bằng Zod trong `schema.ts`.

## 4. Các hướng tiếp cận đã cân nhắc (Approaches)
1. **Hướng A — Server-side URL `searchParams` + PostgreSQL `ILIKE`:**
   - Không cần migration DB hay extension Postgres, nhưng `ILIKE` phân biệt dấu tiếng Việt (gõ `ca phe` không tìm được `Cà phê`).
2. **Hướng B — Server-side URL `searchParams` + PostgreSQL `unaccent` + `ILIKE` (Đã chọn):**
   - Bật extension `unaccent` bằng một Drizzle migration (`CREATE EXTENSION IF NOT EXISTS unaccent;`) và so khớp `unaccent(note) ILIKE unaccent(pattern)`.
   - *Đánh đổi:* Thêm 1 migration nhỏ (tự động chạy qua `drizzle-kit migrate` khi `VERCEL_ENV === 'production'` trong `scripts/vercel-build.mjs`; môi trường local Docker và Preview cần chạy `pnpm db:migrate` thủ công), đổi lại tìm kiếm tiếng Việt có dấu và không dấu đều tự nhiên.
3. **Hướng C — Lọc phía client (Loại bỏ):**
   - Không phù hợp vì danh sách phân trang cursor 50 dòng/lần, sẽ bỏ sót giao dịch cũ.

**Lý do chọn Hướng B:** Trải nghiệm tìm ghi chú tiếng Việt tốt hơn rõ rệt (gõ có dấu hay không dấu đều khớp, bao gồm `đ`/`Đ`), trong khi dự án đã dùng Postgres 16 (Docker) và Neon production hỗ trợ sẵn `unaccent` cùng quy trình `drizzle-kit migrate`.

## 5. Thiết kế chi tiết (Các phần đã chốt)
- **URL & Query Schema (`src/features/transactions/schema.ts`, `src/app/(app)/transactions/page.tsx`):**
  - Thêm vào `listTransactionsQuerySchema`:
    - `q?: string` (trim, tối đa 255 ký tự, chuỗi rỗng coi như `undefined`).
    - `minAmount?: number` (số nguyên dương `1..MAX_AMOUNT`).
    - `maxAmount?: number` (số nguyên dương `1..MAX_AMOUNT`).
  - Trên `page.tsx`: parse `q`, `minAmount`, `maxAmount` từ `searchParams` (giá trị không hợp lệ thì bỏ qua thay vì crash trang) và truyền xuống `listTransactions` cũng như `TransactionsView`.
- **Database Migration (`drizzle/`):**
  - Thêm migration SQL bật extension `CREATE EXTENSION IF NOT EXISTS unaccent;` (an toàn để chạy lặp lại trên local Postgres 16, test DB và Neon production).
- **Repository (`src/features/transactions/repository.ts`):**
  - Nếu có `q`: escape `\`, `%`, `_` rồi lọc `unaccent(transactions.note) ILIKE unaccent('%' || escaped || '%')` (kèm `ESCAPE '\'` rõ ràng).
  - Nếu có `minAmount`: `gte(transactions.amount, filters.minAmount)`.
  - Nếu có `maxAmount`: `lte(transactions.amount, filters.maxAmount)`.
- **Giao diện (`src/features/transactions/components/transactions-view.tsx`):**
  - Hàng bộ lọc trên: ô tìm kiếm ghi chú (icon tìm kiếm + nút xóa nhanh `×`) và 2 ô `Từ (₫)` / `Đến (₫)`.
  - Hàng bộ lọc dưới: giữ nguyên 4 bộ lọc hiện có (Tháng, Ví, Danh mục, Loại).
  - Xử lý nhập liệu & focus: cập nhật URL qua `router.replace` (debounce ~300ms cho ô tìm kiếm và khi Enter/blur cho ô tiền, hoặc debounce đồng nhất), bỏ `key={JSON.stringify(filters)}` trên `<TransactionsView />` và đồng bộ state input khi URL thay đổi (ví dụ bấm "Xóa bộ lọc" hoặc Back/Forward) để không bị mất focus.
  - Validate UX nhẹ ở client: nếu người dùng nhập chuỗi tiền không hợp lệ hoặc `Từ > Đến`, hiển thị gợi ý lỗi nhẹ tại ô nhập và không đẩy giá trị lỗi lên URL.
  - Truyền `q`, `minAmount`, `maxAmount` vào `loadMoreTransactionsAction` khi bấm "Tải thêm".

## 6. Phần để người triển khai quyết định (Left to the builder)
- Chiến lược debounce cụ thể (ms) và thời điểm format lại số tiền hiển thị trong ô `Từ` / `Đến`.
- Cách tổ chức helper parse/escape (`escapeLikePattern`, parse integer query param) và bố cục responsive chi tiết trên mobile/desktop bằng Tailwind classes sẵn có.
- Bộ unit test (schema, escape LIKE, `parseVndInput` edge cases) và integration/component test phù hợp với cấu trúc Vitest của dự án.
