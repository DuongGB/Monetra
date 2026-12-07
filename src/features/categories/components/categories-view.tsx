'use client';

import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import {
  archiveCategoryAction,
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from '@/features/categories/actions';
import type { CategoryDto, CategoryKind } from '@/features/categories/schema';

const PRESET_COLORS = ['#ef4444', '#f97316', '#eab308', '#16a34a', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];

export function CategoriesView({ categories }: { categories: CategoryDto[] }) {
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#ef4444');
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const visible = categories.filter((c) => c.kind === kind);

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
    setColor(kind === 'expense' ? '#ef4444' : '#16a34a');
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(c: CategoryDto) {
    setEditing(c);
    setName(c.name);
    setColor(c.color);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setPending(true);
    try {
      const res = editing
        ? await updateCategoryAction(editing.id, { name, color })
        : await createCategoryAction({ name, kind, icon: 'tag', color });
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
      toast.success(editing ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục.');
      setModalOpen(false);
    } finally {
      setPending(false);
    }
  }

  async function onArchive(id: string) {
    if (!confirm('Lưu trữ danh mục này?')) return;
    const res = await archiveCategoryAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã lưu trữ danh mục.');
  }

  async function onDelete(id: string) {
    if (!confirm('Xóa vĩnh viễn danh mục này?')) return;
    const res = await deleteCategoryAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã xóa danh mục.');
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Danh mục & nguồn thu</h1>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Thêm mới
        </button>
      </header>

      <div role="tablist" className="inline-flex rounded-xl bg-slate-200/70 p-1">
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
            className={`rounded-lg px-4 py-1.5 text-sm font-medium ${
              kind === k ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Chưa có danh mục" description="Thêm danh mục để phân loại giao dịch." />
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {visible.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="text-sm font-medium text-slate-900">{c.name}</span>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => openEdit(c)} aria-label={`Sửa ${c.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onArchive(c.id)} aria-label={`Lưu trữ ${c.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <Archive className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onDelete(c.id)} aria-label={`Xóa ${c.name}`} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Sửa danh mục' : kind === 'expense' ? 'Thêm danh mục chi' : 'Thêm nguồn thu'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {editing ? 'Sửa danh mục' : kind === 'expense' ? 'Thêm danh mục chi' : 'Thêm nguồn thu'}
            </h2>
            <form onSubmit={onSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="c-name" className="block text-sm font-medium text-slate-700">
                  Tên
                </label>
                <input
                  id="c-name"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {fieldErrors.name?.[0] && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.name[0]}
                  </p>
                )}
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-700">Màu sắc</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Chọn màu ${hex}`}
                      className={`h-7 w-7 rounded-full border-2 ${
                        color === hex ? 'border-slate-900 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                {fieldErrors.color?.[0] && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.color[0]}
                  </p>
                )}
              </div>
              {formError && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {formError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                  Hủy
                </button>
                <button type="submit" disabled={pending} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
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
