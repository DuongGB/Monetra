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
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
            Danh mục & nguồn thu
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Phân loại các khoản thu chi để báo cáo trực quan hơn
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn-luxury-primary inline-flex min-h-10 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
        >
          <Plus className="h-4 w-4 stroke-[2.3]" />
          Thêm mới
        </button>
      </header>

      <div
        role="tablist"
        className="grid w-full grid-cols-2 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)] sm:inline-flex sm:w-auto"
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
            className={`min-h-10 touch-manipulation rounded-[9px] px-5 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:min-h-9 sm:py-1.5 dark:focus-visible:ring-accent-400 ${
              kind === k
                ? 'bg-[var(--surface-elevated)] text-accent-900 shadow-xs ring-1 ring-[var(--border)] dark:text-accent-300'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Chưa có danh mục" description="Thêm danh mục để phân loại giao dịch." />
      ) : (
        <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => (
            <li
              key={c.id}
              className="card-surface card-interactive flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[var(--border)] px-4 py-3.5 hover:border-[var(--border-strong)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-black/5 dark:ring-white/10"
                  style={{ backgroundColor: `${c.color}1C` }}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[var(--text)]">
                    {c.name}
                  </span>
                  {c.quickNotes.length > 0 && (
                    <span className="mt-0.5 block text-xs text-[var(--muted)]">
                      {c.quickNotes.length} ghi chú nhanh
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-0.5">
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  aria-label={`Sửa ${c.name}`}
                  className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:focus-visible:ring-accent-400"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmState({ mode: 'archive', category: c })}
                  aria-label={`Lưu trữ ${c.name}`}
                  className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:focus-visible:ring-accent-400"
                >
                  <Archive className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmState({ mode: 'delete', category: c })}
                  aria-label={`Xóa ${c.name}`}
                  className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {archivedVisible.length > 0 && (
        <section className="space-y-3 border-t border-[var(--border)] pt-6">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            aria-expanded={showArchived}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
          >
            <Archive className="h-4 w-4" />
            <span>Đã lưu trữ ({archivedVisible.length})</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${showArchived ? 'rotate-180' : ''}`}
            />
          </button>

          {showArchived && (
            <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {archivedVisible.map((c) => {
                const isRestoring = restoringId === c.id;
                return (
                  <li
                    key={c.id}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/60 px-4 py-3.5 opacity-85 transition-opacity hover:opacity-100"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl opacity-75"
                        style={{ backgroundColor: `${c.color}1A` }}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-medium text-[var(--text-secondary)]">
                          {c.name}
                        </span>
                        <span className="inline-block text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          Đã lưu trữ
                          {c.archivedAt ? ` · ${formatDateVi(new Date(c.archivedAt))}` : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <Link
                        href={`/transactions?categoryId=${c.id}`}
                        aria-label={`Xem giao dịch ${c.name}`}
                        title="Xem lịch sử giao dịch"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:focus-visible:ring-accent-400"
                      >
                        <ListOrdered className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRestore(c)}
                        disabled={isRestoring}
                        aria-label={`Khôi phục ${c.name}`}
                        title="Khôi phục danh mục"
                        className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-accent-700 transition-colors hover:bg-accent-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-accent-400 dark:hover:bg-accent-950/60 dark:focus-visible:ring-accent-400"
                      >
                        <ArchiveRestore className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ mode: 'delete', category: c })}
                        disabled={isRestoring}
                        aria-label={`Xóa ${c.name}`}
                        title="Xóa vĩnh viễn"
                        className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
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
            <label htmlFor="c-name" className="block text-sm font-medium text-[var(--text-secondary)]">
              Tên
            </label>
            <input
              id="c-name"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-luxury mt-1.5 min-h-11 w-full rounded-xl px-3.5 py-2.5 text-base sm:min-h-10 sm:py-2 sm:text-sm"
            />
            {fieldErrors.name?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.name[0]}
              </p>
            )}
          </div>
          <div>
            <span className="block text-sm font-medium text-[var(--text-secondary)]">Màu sắc</span>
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
                      ? 'scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface-elevated)]'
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
              className="btn-luxury-secondary min-h-11 touch-manipulation rounded-xl px-4 py-2.5 text-sm font-medium sm:min-h-10 sm:py-2"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={pending}
              className="btn-luxury-primary min-h-11 touch-manipulation rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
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
