'use client';

import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { Dialog } from '@/components/ui/dialog';
import {
  archiveCategoryAction,
  createCategoryAction,
  deleteCategoryAction,
  unarchiveCategoryAction,
  updateCategoryAction,
} from '@/features/categories/actions';
import { CategoryQuickNotesEditor } from '@/features/categories/components/category-quick-notes-editor';
import type { CategoryDto, CategoryKind } from '@/features/categories/schema';
import { formatDateVi } from '@/lib/date';

const PRESET_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#16a34a',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
];

type ConfirmState = { mode: 'archive' | 'delete'; category: CategoryDto } | null;

export function CategoriesView({ categories }: { categories: CategoryDto[] }) {
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#ef4444');
  const [quickNotes, setQuickNotes] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmPending, setConfirmPending] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const visible = categories.filter((c) => c.kind === kind && !c.archivedAt);
  const archivedVisible = categories.filter((c) => c.kind === kind && Boolean(c.archivedAt));

  function openCreate() {
    setEditing(null);
    setName('');
    setColor(kind === 'expense' ? '#ef4444' : '#16a34a');
    setQuickNotes([]);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(c: CategoryDto) {
    setEditing(c);
    setName(c.name);
    setColor(c.color);
    setQuickNotes(c.quickNotes);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setFieldErrors({});
    setFormError(null);
    setPending(true);
    try {
      const res = editing
        ? await updateCategoryAction(editing.id, { name, color, quickNotes })
        : await createCategoryAction({ name, kind, icon: 'tag', color, quickNotes });
      if (!res.ok) {
        if (res.error.fieldErrors && Object.keys(res.error.fieldErrors).length > 0) {
          setFieldErrors(res.error.fieldErrors);
          if (res.error.fieldErrors._form?.[0]) {
            setFormError(res.error.fieldErrors._form[0]);
            toast.error(res.error.fieldErrors._form[0]);
          }
        } else {
          setFormError(res.error.message);
          toast.error(res.error.message);
        }
        return;
      }
      toast.success(editing ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục.');
      setModalOpen(false);
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmState || confirmPending) return;
    setConfirmPending(true);
    try {
      if (confirmState.mode === 'archive') {
        const res = await archiveCategoryAction(confirmState.category.id);
        if (!res.ok) toast.error(res.error.message);
        else {
          toast.success('Đã lưu trữ danh mục.');
          setConfirmState(null);
        }
      } else {
        const res = await deleteCategoryAction(confirmState.category.id);
        if (!res.ok) toast.error(res.error.message);
        else {
          toast.success('Đã xóa danh mục.');
          setConfirmState(null);
        }
      }
    } catch {
      toast.error('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setConfirmPending(false);
    }
  }

  async function handleRestore(category: CategoryDto) {
    if (restoringId) return;
    setRestoringId(category.id);
    try {
      const res = await unarchiveCategoryAction(category.id);
      if (!res.ok) toast.error(res.error.message);
      else toast.success('Đã khôi phục danh mục.');
    } catch {
      toast.error('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
            Danh mục & nguồn thu
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Phân loại các khoản thu chi để báo cáo trực quan hơn
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-accent-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-accent-950 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
        >
          <Plus className="h-4 w-4" />
          Thêm mới
        </button>
      </header>

      <div
        role="tablist"
        className="grid w-full grid-cols-2 rounded-xl bg-stone-200/70 p-1 sm:inline-flex sm:w-auto dark:bg-stone-800/80"
      >
        {([
          ['expense', 'Danh mục chi'],
          ['income', 'Nguồn thu nhập'],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={`touch-manipulation rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:py-1.5 dark:focus-visible:ring-accent-400 ${
              kind === k
                ? 'bg-white text-accent-800 shadow-xs dark:bg-stone-900 dark:text-accent-400'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Chưa có danh mục" description="Thêm danh mục để phân loại giao dịch." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((c) => (
            <li
              key={c.id}
              className="card-surface flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white px-4 py-3.5 transition-all hover:border-accent-800/30 dark:border-stone-800/90 dark:bg-stone-900 dark:hover:border-accent-500/30"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${c.color}1A` }}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                    {c.name}
                  </span>
                  {c.quickNotes.length > 0 && (
                    <span className="block text-xs text-stone-400 dark:text-stone-500">
                      {c.quickNotes.length} ghi chú nhanh
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  aria-label={`Sửa ${c.name}`}
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmState({ mode: 'archive', category: c })}
                  aria-label={`Lưu trữ ${c.name}`}
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
                >
                  <Archive className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmState({ mode: 'delete', category: c })}
                  aria-label={`Xóa ${c.name}`}
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {archivedVisible.length > 0 && (
        <section className="space-y-3 border-t border-stone-200/80 pt-5 dark:border-stone-800/80">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            aria-expanded={showArchived}
            className="inline-flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
          >
            <Archive className="h-4 w-4" />
            <span>Đã lưu trữ ({archivedVisible.length})</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${showArchived ? 'rotate-180' : ''}`}
            />
          </button>

          {showArchived && (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {archivedVisible.map((c) => {
                const isRestoring = restoringId === c.id;
                return (
                  <li
                    key={c.id}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-dashed border-stone-300/90 bg-stone-50/80 px-4 py-3.5 opacity-85 transition-opacity hover:opacity-100 dark:border-stone-700/80 dark:bg-stone-900/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl opacity-75"
                        style={{ backgroundColor: `${c.color}1A` }}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-medium text-stone-700 dark:text-stone-200">
                          {c.name}
                        </span>
                        <span className="inline-block text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          Đã lưu trữ
                          {c.archivedAt ? ` · ${formatDateVi(new Date(c.archivedAt))}` : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Link
                        href={`/transactions?categoryId=${c.id}`}
                        aria-label={`Xem giao dịch ${c.name}`}
                        title="Xem lịch sử giao dịch"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
                      >
                        <ListOrdered className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRestore(c)}
                        disabled={isRestoring}
                        aria-label={`Khôi phục ${c.name}`}
                        title="Khôi phục danh mục"
                        className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-accent-700 transition-colors hover:bg-accent-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-accent-400 dark:hover:bg-accent-950/60 dark:focus-visible:ring-accent-400"
                      >
                        <ArchiveRestore className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ mode: 'delete', category: c })}
                        disabled={isRestoring}
                        aria-label={`Xóa ${c.name}`}
                        title="Xóa vĩnh viễn"
                        className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing ? 'Sửa danh mục' : kind === 'expense' ? 'Thêm danh mục chi' : 'Thêm nguồn thu'
        }
        mobileSheet
        disableClose={pending}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="c-name"
              className="block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Tên
            </label>
            <input
              id="c-name"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:min-h-0 sm:py-2 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:focus:border-accent-400"
            />
            {fieldErrors.name?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.name[0]}
              </p>
            )}
          </div>
          <div>
            <span className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Màu sắc
            </span>
            <div className="mt-2.5 flex flex-wrap gap-3 sm:gap-2.5">
              {PRESET_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Chọn màu ${hex}`}
                  aria-pressed={color === hex}
                  className={`h-9 w-9 touch-manipulation rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 sm:h-7 sm:w-7 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900 ${
                    color === hex
                      ? 'scale-110 ring-2 ring-stone-900 ring-offset-2 dark:ring-stone-100 dark:ring-offset-stone-900'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {fieldErrors.color?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.color[0]}
              </p>
            )}
          </div>
          <CategoryQuickNotesEditor
            value={quickNotes}
            onChange={setQuickNotes}
            disabled={pending}
            error={fieldErrors.quickNotes?.[0]}
          />
          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
            >
              {formError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5 pt-2 sm:flex sm:justify-end sm:gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={pending}
              className="min-h-11 touch-manipulation rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-all hover:bg-stone-50 active:scale-[0.98] sm:min-h-0 sm:py-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 touch-manipulation rounded-xl bg-accent-900 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-accent-950 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-0 sm:py-2 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
            >
              {pending ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      </Dialog>

      <AlertDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirmAction}
        title={
          confirmState?.mode === 'archive'
            ? `Lưu trữ danh mục "${confirmState.category.name}"?`
            : `Xóa vĩnh viễn danh mục "${confirmState?.category.name ?? ''}"?`
        }
        description={
          confirmState?.mode === 'archive'
            ? 'Danh mục sẽ bị ẩn khi tạo giao dịch mới nhưng các giao dịch cũ vẫn giữ nguyên.'
            : 'Hành động này không thể hoàn tác. Chỉ có thể xóa danh mục chưa được sử dụng.'
        }
        confirmLabel={confirmState?.mode === 'archive' ? 'Lưu trữ' : 'Xóa danh mục'}
        cancelLabel="Hủy"
        variant={confirmState?.mode === 'archive' ? 'warning' : 'danger'}
        pending={confirmPending}
      />
    </div>
  );
}
