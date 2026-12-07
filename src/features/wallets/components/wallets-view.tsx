'use client';

import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import {
  archiveWalletAction,
  createWalletAction,
  deleteWalletAction,
  updateWalletAction,
} from '@/features/wallets/actions';
import type { WalletDto, WalletType } from '@/features/wallets/schema';
import { formatVnd } from '@/lib/money';

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Tiền mặt',
  bank: 'Ngân hàng',
  ewallet: 'Ví điện tử',
  credit_card: 'Thẻ tín dụng',
};

export function WalletsView({ wallets }: { wallets: WalletDto[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WalletDto | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setModalOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen]);

  function openCreate() {
    setEditing(null);
    setName('');
    setType('bank');
    setOpeningBalance('0');
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(w: WalletDto) {
    setEditing(w);
    setName(w.name);
    setType(w.type);
    setOpeningBalance(String(w.openingBalance));
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = Number(openingBalance.trim());
    if (!Number.isInteger(parsed)) {
      setFieldErrors({ openingBalance: ['Số dư ban đầu phải là số nguyên (VND).'] });
      return;
    }

    setPending(true);
    try {
      const payload = {
        name,
        type,
        openingBalance: parsed,
      };
      const res = editing
        ? await updateWalletAction(editing.id, payload)
        : await createWalletAction(payload);
      if (!res.ok) {
        if (res.error.fieldErrors && Object.keys(res.error.fieldErrors).length > 0) {
          setFieldErrors(res.error.fieldErrors);
          if (res.error.fieldErrors._form?.[0]) {
            setFormError(res.error.fieldErrors._form[0]);
          }
        } else {
          setFormError(res.error.message);
        }
        return;
      }
      toast.success(editing ? 'Đã cập nhật ví.' : 'Đã thêm ví mới.');
      setModalOpen(false);
    } finally {
      setPending(false);
    }
  }

  async function onArchive(id: string) {
    if (!confirm('Lưu trữ ví này? Lịch sử giao dịch vẫn được giữ nguyên.')) return;
    const res = await archiveWalletAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã lưu trữ ví.');
  }

  async function onDelete(id: string) {
    if (!confirm('Xóa vĩnh viễn ví này?')) return;
    const res = await deleteWalletAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã xóa ví.');
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ví & tài khoản</h1>
          <Link href="/categories" className="text-sm font-medium text-teal-700 hover:underline md:hidden">
            Quản lý danh mục & nguồn thu →
          </Link>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Thêm ví
        </button>
      </header>

      {wallets.length === 0 ? (
        <EmptyState
          title="Chưa có ví nào"
          description="Tạo ví tiền mặt, ngân hàng hoặc ví điện tử để theo dõi số dư."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {wallets.map((w) => (
            <div key={w.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {WALLET_TYPE_LABELS[w.type]}
                  </span>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900">{w.name}</h2>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    aria-label={`Sửa ${w.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onArchive(w.id)}
                    aria-label={`Lưu trữ ${w.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(w.id)}
                    aria-label={`Xóa ${w.name}`}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">{formatVnd(w.balance)}</p>
              <p className="mt-1 text-xs text-slate-500">Số dư đầu: {formatVnd(w.openingBalance)}</p>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Sửa ví' : 'Thêm ví mới'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {editing ? 'Sửa ví' : 'Thêm ví mới'}
            </h2>
            <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="w-name" className="block text-sm font-medium text-slate-700">
                  Tên ví
                </label>
                <input
                  id="w-name"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Vietcombank"
                />
                {fieldErrors.name?.[0] && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.name[0]}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="w-type" className="block text-sm font-medium text-slate-700">
                  Loại ví
                </label>
                <select
                  id="w-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as WalletType)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {Object.entries(WALLET_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                {fieldErrors.type?.[0] && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.type[0]}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="w-opening" className="block text-sm font-medium text-slate-700">
                  Số dư ban đầu (VND)
                </label>
                <input
                  id="w-opening"
                  type="number"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {fieldErrors.openingBalance?.[0] && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.openingBalance[0]}
                  </p>
                )}
              </div>
              {formError && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {formError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {pending ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
