'use client';
export default function ReportError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="card-surface space-y-4 rounded-2xl p-6">
      <p>Không thể tải báo cáo. Vui lòng thử lại.</p>
      <button className="btn-luxury-primary rounded-xl px-4 py-2" onClick={retry}>
        Thử lại
      </button>
    </div>
  );
}
