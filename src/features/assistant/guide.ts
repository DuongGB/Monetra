export const QUICK_START_STEPS = [
  {
    step: '01',
    id: 'quick-wallet',
    title: 'Thiết lập ví & số dư đầu',
    description:
      'Vào Ví → Thêm ví. Nhập Tên ví, chọn Loại ví (tiền mặt, ngân hàng, ví điện tử hoặc thẻ tín dụng), nhập Số dư ban đầu (VND) rồi lưu.',
    href: '/wallets',
    cta: 'Mở trang Ví',
  },
  {
    step: '02',
    id: 'quick-transaction',
    title: 'Ghi giao dịch siêu tốc',
    description:
      'Bấm nút + ở giữa thanh điều hướng (mobile) hoặc trên thanh bên (desktop). Chọn loại giao dịch, nhập số tiền và các thông tin cần thiết, rồi bấm Lưu giao dịch.',
    href: '/transactions',
    cta: 'Xem Giao dịch',
  },
  {
    step: '03',
    id: 'quick-report',
    title: 'Theo dõi báo cáo dòng tiền',
    description:
      'Xem cơ cấu chi theo danh mục, xu hướng thu chi theo thời gian và tỉ lệ tiết kiệm từng kỳ.',
    href: '/reports',
    cta: 'Mở Báo cáo',
  },
] as const;

export const SHORTHAND_EXAMPLES = [
  { input: '50k', result: '50.000 ₫', note: 'Viết tắt nghìn đồng (hỗ trợ cả 25.5k hoặc 25,5k)' },
  {
    input: '1.2tr',
    result: '1.200.000 ₫',
    note: 'Viết tắt triệu đồng (hỗ trợ dấu chấm hoặc phẩy)',
  },
  {
    input: '1.500.000',
    result: '1.500.000 ₫',
    note: 'Nhập số đầy đủ, có hoặc không có dấu phân cách',
  },
] as const;

export const FEATURE_GUIDES = [
  {
    id: 'overview',
    title: 'Tổng quan (Dashboard)',
    points: [
      'Hiển thị tổng số dư cộng gộp từ tất cả các ví đang hoạt động.',
      'Theo dõi nhanh tổng thu, tổng chi, chênh lệch và tỉ lệ tiết kiệm trong tháng hiện tại.',
      'Biểu đồ donut tóm tắt cơ cấu chi theo danh mục. Trang cũng hiển thị 5 giao dịch gần nhất.',
    ],
  },
  {
    id: 'transactions',
    title: 'Giao dịch & Chuyển ví',
    points: [
      'Hỗ trợ 3 loại: Chi tiêu (trừ số dư ví), Thu nhập (cộng số dư ví) và Chuyển ví (chuyển tiền giữa 2 ví).',
      'Lọc nhanh theo tháng, ví, danh mục hoặc loại giao dịch; số dư tự động tính lại khi sửa hoặc xóa.',
      'Mẹo: Hệ thống tự nhớ ví bạn vừa dùng gần nhất để tiết kiệm thao tác.',
    ],
  },
  {
    id: 'reports',
    title: 'Báo cáo & Phân tích',
    points: [
      'Chọn nhanh kỳ phân tích (Tháng này, Tháng trước, 3 tháng, 6 tháng, Năm nay) hoặc khoảng ngày tùy chọn.',
      'So sánh phần trăm tăng/giảm so với kỳ liền trước có cùng độ dài.',
      'Bấm trực tiếp vào tên danh mục trong bảng cơ cấu chi để xem danh sách giao dịch tương ứng.',
    ],
  },
  {
    id: 'wallets-categories',
    title: 'Ví & Danh mục',
    points: [
      'Tách riêng Danh mục chi và Nguồn thu nhập với màu sắc tùy chọn dễ nhận diện trên biểu đồ.',
      'Lưu trữ (Archive): Ẩn ví hoặc danh mục khỏi form tạo giao dịch mới nhưng vẫn giữ nguyên toàn bộ lịch sử cũ.',
      'Bạn có thể mở mục "Đã lưu trữ" ở cuối trang để khôi phục bất kỳ lúc nào.',
    ],
  },
] as const;

export const FAQ_ITEMS = [
  {
    id: 'change-password',
    question: 'Đổi mật khẩu ở đâu?',
    answer:
      'Vào Cài đặt → Bảo mật — Đổi mật khẩu. Nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới trong biểu mẫu, rồi bấm Đổi mật khẩu. Chỉ nhập mật khẩu trong biểu mẫu Cài đặt.',
  },
  {
    id: 'about-monetra',
    question: 'Monetra dùng để làm gì?',
    answer:
      'Monetra là ứng dụng quản lý tài chính cá nhân. Bạn có thể theo dõi số dư theo từng ví, ghi thu nhập, chi tiêu và chuyển ví, phân loại giao dịch và xem báo cáo dòng tiền theo kỳ.',
  },
  {
    id: 'record-transfer',
    question: 'Làm sao ghi một khoản chuyển giữa hai ví?',
    answer:
      'Mở Thêm giao dịch → Chuyển ví. Chọn ví chuyển tiền và ví đích, nhập số tiền rồi bấm Lưu giao dịch. Bạn cần ít nhất hai ví đang hoạt động.',
  },
  {
    id: 'edit-transaction',
    question: 'Làm sao sửa hoặc xóa một giao dịch?',
    answer:
      'Mở Giao dịch và tìm khoản cần thay đổi. Dùng nút Sửa giao dịch để chỉnh thông tin rồi bấm Cập nhật, hoặc dùng nút Xóa giao dịch và xác nhận.',
  },
  {
    id: 'create-category',
    question: 'Thêm danh mục chi hoặc nguồn thu ở đâu?',
    answer:
      'Mở Danh mục, chọn tab danh mục chi hoặc nguồn thu tùy khoản muốn phân loại, rồi bấm Thêm mới. Nhập tên và lưu danh mục.',
  },
  {
    id: 'display-name',
    question: 'Đổi tên hiển thị ở đâu?',
    answer: 'Vào Cài đặt → Hồ sơ cá nhân. Sửa ô Tên hiển thị rồi bấm Lưu thay đổi.',
  },
  {
    id: 'balance-privacy',
    question: 'Làm sao ẩn hoặc hiện số dư?',
    answer:
      'Dùng nút Ẩn số dư hoặc Hiện số dư trên Tổng quan hoặc trang Ví. Để tự động ẩn khi mở Monetra, vào Cài đặt và bật Ẩn số dư mặc định khi mở ứng dụng.',
  },
  {
    id: 'transaction-defaults',
    question: 'Chọn ví và loại giao dịch mặc định ở đâu?',
    answer:
      'Trong Cài đặt, dùng Ví mặc định khi thêm giao dịch và Loại giao dịch mặc định. Chọn Tự động cho ví nếu muốn dùng lại ví gần nhất.',
  },
  {
    id: 'accent-color',
    question: 'Làm sao đổi màu nhấn của ứng dụng?',
    answer: 'Mở Cài đặt và chọn màu bạn thích trong mục Màu nhấn.',
  },
  {
    id: 'transfers-in-reports',
    question: 'Tại sao chuyển ví không làm tăng thu nhập hay chi tiêu trong Báo cáo?',
    answer:
      'Chuyển ví chỉ di chuyển tiền giữa hai ví của chính bạn (ví dụ rút tiền từ ngân hàng sang tiền mặt), tổng tài sản không đổi nên Monetra tự động loại trừ khỏi thống kê thu/chi để báo cáo luôn chính xác.',
  },
  {
    id: 'archive-delete',
    question: 'Khi nào nên Lưu trữ (Archive) và khi nào nên Xóa vĩnh viễn?',
    answer:
      'Chỉ có thể xóa vĩnh viễn ví hoặc danh mục chưa phát sinh giao dịch nào. Nếu đã có lịch sử giao dịch, hãy chọn Lưu trữ để ẩn khỏi danh sách chính mà không làm sai lệch số dư hay báo cáo cũ.',
  },
  {
    id: 'dark-mode',
    question: 'Mình có thể bật giao diện tối (Dark mode) ở đâu?',
    answer:
      'Trên mobile, bấm biểu tượng Mặt trăng/Mặt trời ở góc trên bên phải. Trên desktop, dùng thanh chuyển Sáng / Tối / Hệ thống ở góc dưới thanh bên trái.',
  },
  {
    id: 'balance-update',
    question: 'Số dư ví có tự cập nhật khi mình sửa hoặc xóa giao dịch cũ không?',
    answer:
      'Có. Số dư hiện tại của mỗi ví luôn được tính tự động từ số dư ban đầu cộng/trừ toàn bộ giao dịch hợp lệ của ví đó, nên mọi thao tác thêm, sửa, xóa đều đồng bộ tức thì.',
  },
] as const;

export const GUIDE_ANSWERS = [
  ...QUICK_START_STEPS.map(({ id, title, description }) => ({ id, title, text: description })),
  ...FEATURE_GUIDES.map(({ id, title, points }) => ({ id, title, text: points.join('\n') })),
  ...FAQ_ITEMS.map(({ id, question, answer }) => ({ id, title: question, text: answer })),
  {
    id: 'amount-shortcuts',
    title: 'Cách nhập số tiền viết tắt (k, tr)',
    text: SHORTHAND_EXAMPLES.map(
      ({ input, result, note }) => `${input} → ${result}. ${note}.`,
    ).join('\n'),
  },
];
