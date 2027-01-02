# Monetra

Monetra là ứng dụng web quản lý tài chính cá nhân bằng tiếng Việt. Bạn có thể ghi thu chi bằng đồng Việt Nam (₫), theo dõi số dư từng ví và xem mình để dành được bao nhiêu mỗi tháng trên máy tính hoặc điện thoại.

[Phiên bản v2.1.0](https://github.com/DuongGB/Monetra/tree/v2.1.0) · [Tính năng](#tính-năng) · [Hướng dẫn triển khai](docs/DEPLOYMENT.md) · [Tác giả](#tác-giả)

## Video giới thiệu

<a href="docs/media/monetra.mp4"><img src="docs/media/monetra.avif" width="100%" alt="Demo Monetra v3.0 với giao diện kính mờ, ghi thu chi 280k, báo cáo lịch thu chi theo ngày, chọn 5 màu nhấn và chuyển giao diện sáng tối"></a>

[Xem video Full HD · 1 phút](docs/media/monetra.mp4)

Video dùng dữ liệu minh họa trên giao diện kính mờ **v3.0** để trình bày cách ẩn số dư, ghi nhanh khoản mua sách 280.000 ₫, tìm lại giao dịch không dấu và xem **Báo cáo & Lịch thu chi theo ngày**. Từ **00:37**, bạn có thể xem cách thử cả năm màu nhấn, quét chuyển giữa giao diện sáng và tối, cùng giao diện trên điện thoại.

## Tính năng

- **Quản lý nhiều ví.** Xem tổng số dư và số tiền trong từng ví tiền mặt, tài khoản ngân hàng, ví điện tử hoặc thẻ tín dụng.
- **Ghi thu chi và chuyển ví.** Nhập nhanh số tiền như `280k`, chọn danh mục và thêm ghi chú. Khi chuyển tiền giữa hai ví, Monetra không tính số tiền đó vào thu nhập hay chi tiêu.
- **Tra cứu giao dịch.** Kết hợp bộ lọc theo tháng, ví, danh mục và loại giao dịch để tìm khoản cần kiểm tra.
- **Xem báo cáo.** So sánh thu nhập với chi tiêu, xem tỷ lệ tiết kiệm và tìm những danh mục chiếm phần lớn ngân sách trong kỳ.
- **Tùy chỉnh giao diện.** Vào **Cài đặt → Cá nhân hóa** để chọn màu nhấn và chế độ sáng, tối hoặc theo hệ thống. Khi cần, bạn có thể ẩn số dư ngay trên trang tổng quan.

## Điểm mới trong v2.1.0

- **Tìm kiếm không dấu và lọc theo số tiền.** Gõ `mua sach` để tìm ghi chú “Mua sách”. Đặt mức tối thiểu và tối đa để thu hẹp kết quả. Bộ lọc lấy cả giao dịch bằng hai mức đã nhập.
- **Tổng kết hằng ngày.** Chọn giờ nhận trong **Cài đặt → Thông báo tổng kết hằng ngày**. Mở thông báo từ biểu tượng chuông để xem báo cáo của ngày hôm trước.

## Bắt đầu sử dụng

1. Đăng ký bằng email và nhập mã xác thực gồm 6 chữ số được gửi đến hộp thư.
2. Mở mục **Ví** để thiết lập số dư ban đầu cho ví **Tiền mặt** hoặc thêm tài khoản khác.
3. Chọn **Thêm giao dịch** để ghi khoản thu hoặc chi đầu tiên, sau đó mở **Báo cáo** để xem kết quả.

## Triển khai

Monetra sử dụng Next.js, TypeScript và PostgreSQL. [Hướng dẫn triển khai trên Vercel và Neon](docs/DEPLOYMENT.md) trình bày cách cấu hình cơ sở dữ liệu, email xác thực và kiểm tra sau khi triển khai. Để thiết lập lịch gửi thông báo, xem [tài liệu tổng kết hằng ngày](docs/daily-summary-notifications.md).

## Tác giả

**Nguyễn Tấn Thái Dương** (Dev Duong) · [@DuongGB trên GitHub](https://github.com/DuongGB)
