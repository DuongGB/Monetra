import {
  Archive,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  Keyboard,
  LayoutDashboard,
  ListOrdered,
  PlusCircle,
  Tags,
  Wallet,
  Zap,
} from 'lucide-react';
import Link from 'next/link';

const QUICK_START_STEPS = [
  {
    step: '01',
    icon: Wallet,
    title: 'Thiết lập ví & số dư đầu',
    description:
      'Tạo các ví tiền mặt, ngân hàng, ví điện tử hoặc thẻ tín dụng bạn đang dùng cùng số dư ban đầu.',
    href: '/wallets',
    cta: 'Mở trang Ví',
  },
  {
    step: '02',
    icon: PlusCircle,
    title: 'Ghi giao dịch siêu tốc',
    description:
      'Bấm nút + ở giữa thanh điều hướng (mobile) hoặc trên thanh bên (desktop) để ghi thu, chi hoặc chuyển ví.',
    href: '/transactions',
    cta: 'Xem Giao dịch',
  },
  {
    step: '03',
    icon: BarChart3,
    title: 'Theo dõi báo cáo dòng tiền',
    description:
      'Xem cơ cấu chi theo danh mục, xu hướng thu chi theo thời gian và tỉ lệ tiết kiệm từng kỳ.',
    href: '/reports',
    cta: 'Mở Báo cáo',
  },
];

const SHORTHAND_EXAMPLES = [
  { input: '50k', result: '50.000 ₫', note: 'Viết tắt nghìn đồng (hỗ trợ cả 25.5k hoặc 25,5k)' },
  { input: '1.2tr', result: '1.200.000 ₫', note: 'Viết tắt triệu đồng (hỗ trợ dấu chấm hoặc phẩy)' },
  { input: '1.500.000', result: '1.500.000 ₫', note: 'Nhập số đầy đủ, có hoặc không có dấu phân cách' },
];

const FEATURE_GUIDES = [
  {
    icon: LayoutDashboard,
    title: 'Tổng quan (Dashboard)',
    points: [
      'Hiển thị tổng số dư cộng gộp từ tất cả các ví đang hoạt động.',
      'Theo dõi nhanh tổng thu, tổng chi, chênh lệch và tỉ lệ tiết kiệm trong tháng hiện tại.',
      'Biểu đồ donut tóm tắt 5 danh mục chi lớn nhất cùng 5 giao dịch gần nhất.',
    ],
  },
  {
    icon: ListOrdered,
    title: 'Giao dịch & Chuyển ví',
    points: [
      'Hỗ trợ 3 loại: Chi tiêu (trừ số dư ví), Thu nhập (cộng số dư ví) và Chuyển ví (chuyển tiền giữa 2 ví).',
      'Lọc nhanh theo tháng, ví, danh mục hoặc loại giao dịch; số dư tự động tính lại khi sửa hoặc xóa.',
      'Mẹo: Hệ thống tự nhớ ví bạn vừa dùng gần nhất để tiết kiệm thao tác.',
    ],
  },
  {
    icon: BarChart3,
    title: 'Báo cáo & Phân tích',
    points: [
      'Chọn nhanh kỳ phân tích (Tháng này, Tháng trước, 3 tháng, 6 tháng, Năm nay) hoặc khoảng ngày tùy chọn.',
      'So sánh phần trăm tăng/giảm so với kỳ liền trước có cùng độ dài.',
      'Bấm trực tiếp vào tên danh mục trong bảng cơ cấu chi để xem danh sách giao dịch tương ứng.',
    ],
  },
  {
    icon: Tags,
    title: 'Ví & Danh mục',
    points: [
      'Tách riêng Danh mục chi và Nguồn thu nhập với màu sắc tùy chọn dễ nhận diện trên biểu đồ.',
      'Lưu trữ (Archive): Ẩn ví hoặc danh mục khỏi form tạo giao dịch mới nhưng vẫn giữ nguyên toàn bộ lịch sử cũ.',
      'Bạn có thể mở mục "Đã lưu trữ" ở cuối trang để khôi phục bất kỳ lúc nào.',
    ],
  },
];

const FAQ_ITEMS = [
  {
    question: 'Tại sao chuyển ví không làm tăng thu nhập hay chi tiêu trong Báo cáo?',
    answer:
      'Chuyển ví chỉ di chuyển tiền giữa hai ví của chính bạn (ví dụ rút tiền từ ngân hàng sang tiền mặt), tổng tài sản không đổi nên Monetra tự động loại trừ khỏi thống kê thu/chi để báo cáo luôn chính xác.',
  },
  {
    question: 'Khi nào nên Lưu trữ (Archive) và khi nào nên Xóa vĩnh viễn?',
    answer:
      'Chỉ có thể xóa vĩnh viễn ví hoặc danh mục chưa phát sinh giao dịch nào. Nếu đã có lịch sử giao dịch, hãy chọn Lưu trữ để ẩn khỏi danh sách chính mà không làm sai lệch số dư hay báo cáo cũ.',
  },
  {
    question: 'Mình có thể bật giao diện tối (Dark mode) ở đâu?',
    answer:
      'Trên mobile, bấm biểu tượng Mặt trăng/Mặt trời ở góc trên bên phải. Trên desktop, dùng thanh chuyển Sáng / Tối / Hệ thống ở góc dưới thanh bên trái.',
  },
  {
    question: 'Số dư ví có tự cập nhật khi mình sửa hoặc xóa giao dịch cũ không?',
    answer:
      'Có. Số dư hiện tại của mỗi ví luôn được tính tự động từ số dư ban đầu cộng/trừ toàn bộ giao dịch hợp lệ của ví đó, nên mọi thao tác thêm, sửa, xóa đều đồng bộ tức thì.',
  },
];

export default function GuidePage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Tài liệu hướng dẫn</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-stone-900 sm:text-[1.75rem] dark:text-stone-50">
            Hướng dẫn sử dụng
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Làm quen nhanh với Monetra, mẹo ghi chép siêu tốc và giải đáp thường gặp
          </p>
        </div>
        <Link
          href="/"
          className="card-surface inline-flex w-fit shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-all hover:bg-stone-50 hover:text-stone-900 active:scale-[0.98] sm:px-4 sm:text-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          <span>Về Tổng quan</span>
          <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Link>
      </header>

      {/* Quick Start 3 Steps */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
          Bắt đầu nhanh trong 3 bước
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-3">
          {QUICK_START_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="card-surface flex min-w-0 flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-bold tracking-wider text-stone-400 tabular-nums dark:text-stone-500">
                      BƯỚC {item.step}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-base font-semibold text-stone-900 dark:text-stone-50">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    {item.description}
                  </p>
                </div>
                <Link
                  href={item.href}
                  className="mt-4 inline-flex touch-manipulation items-center gap-1.5 text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shorthand Amount Input + Shortcuts */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <section className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 lg:col-span-7 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Zap className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                Mẹo nhập số tiền viết tắt
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Gõ nhanh ở ô Số tiền, Monetra sẽ tự quy đổi sang VND
              </p>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-stone-100 dark:divide-stone-800/80">
            {SHORTHAND_EXAMPLES.map((ex) => (
              <li
                key={ex.input}
                className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <code className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100">
                    {ex.input}
                  </code>
                  <span className="text-stone-400">→</span>
                  <span className="text-sm font-semibold text-emerald-800 tabular-nums dark:text-emerald-400">
                    {ex.result}
                  </span>
                </div>
                <span className="text-xs text-stone-500 dark:text-stone-400">{ex.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 lg:col-span-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
              <Keyboard className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                Phím tắt & Thao tác nhanh
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Thao tác mượt hơn trên máy tính
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center justify-between gap-3 rounded-xl bg-stone-50/90 px-3.5 py-2.5 dark:bg-stone-800/50">
              <span className="text-stone-700 dark:text-stone-200">Ẩn / hiện thanh bên</span>
              <kbd className="shrink-0 rounded-lg border border-stone-200 bg-white px-2 py-0.5 text-xs font-semibold text-stone-700 shadow-2xs dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
                Ctrl + B
              </kbd>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl bg-stone-50/90 px-3.5 py-2.5 dark:bg-stone-800/50">
              <span className="text-stone-700 dark:text-stone-200">Đóng hộp thoại / form</span>
              <kbd className="shrink-0 rounded-lg border border-stone-200 bg-white px-2 py-0.5 text-xs font-semibold text-stone-700 shadow-2xs dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
                Esc
              </kbd>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              <ArrowLeftRight className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Chuyển tiền giữa hai ví bằng tab <strong>Chuyển ví</strong> trong form thêm giao dịch để giữ số liệu thu/chi chuẩn xác.
              </span>
            </li>
          </ul>
        </section>
      </div>

      {/* Feature Guides */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
          Chi tiết các khu vực chính
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
          {FEATURE_GUIDES.map((guide) => {
            const Icon = guide.icon;
            return (
              <div
                key={guide.title}
                className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                    {guide.title}
                  </h3>
                </div>
                <ul className="mt-3.5 space-y-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                  {guide.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700 dark:bg-emerald-400"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="card-surface rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            <Archive className="h-4 w-4" />
          </span>
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
            Câu hỏi thường gặp
          </h2>
        </div>

        <div className="mt-3 divide-y divide-stone-100 dark:divide-stone-800/80">
          {FAQ_ITEMS.map((faq) => (
            <details key={faq.question} className="group py-3 first:pt-1 last:pb-0">
              <summary className="flex min-h-10 cursor-pointer list-none touch-manipulation items-center justify-between gap-3 text-sm font-medium text-stone-900 transition-colors hover:text-emerald-800 focus-visible:outline-none dark:text-stone-100 dark:hover:text-emerald-400 [&::-webkit-details-marker]:hidden">
                <span>{faq.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-2 pr-6 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
