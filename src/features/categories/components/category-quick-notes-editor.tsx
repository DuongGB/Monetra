'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import {
  MAX_QUICK_NOTES_PER_CATEGORY,
  MAX_QUICK_NOTE_LENGTH,
  hasQuickNote,
} from '@/features/categories/quick-notes';

interface CategoryQuickNotesEditorProps {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  error?: string;
}

export function CategoryQuickNotesEditor({
  value,
  onChange,
  disabled = false,
  error,
}: CategoryQuickNotesEditorProps) {
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const isLimitReached = value.length >= MAX_QUICK_NOTES_PER_CATEGORY;

  function handleAdd() {
    if (disabled) return;
    setLocalError(null);

    const trimmed = draft.trim();
    if (!trimmed) {
      setLocalError('Vui lòng nhập nội dung ghi chú nhanh.');
      return;
    }
    if (trimmed.length > MAX_QUICK_NOTE_LENGTH) {
      setLocalError(`Mỗi ghi chú nhanh tối đa ${MAX_QUICK_NOTE_LENGTH} ký tự.`);
      return;
    }
    if (hasQuickNote(value, trimmed)) {
      setLocalError('Ghi chú nhanh này đã tồn tại.');
      return;
    }
    if (isLimitReached) {
      setLocalError(`Mỗi danh mục tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú nhanh.`);
      return;
    }

    onChange([...value, trimmed]);
    setDraft('');
  }

  function handleRemove(index: number) {
    if (disabled) return;
    setLocalError(null);
    onChange(value.filter((_, i) => i !== index));
  }

  const displayedError = localError ?? error;

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="c-quick-note-input"
          className="block text-sm font-medium text-[var(--text-secondary)]"
        >
          Ghi chú nhanh
        </label>
        <span className="text-xs font-medium text-[var(--muted)] tabular-nums">
          {value.length}/{MAX_QUICK_NOTES_PER_CATEGORY}
        </span>
      </div>

      <div className="mt-1.5 flex gap-2">
        <input
          id="c-quick-note-input"
          type="text"
          maxLength={MAX_QUICK_NOTE_LENGTH}
          disabled={disabled || isLimitReached}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (localError) setLocalError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={
            isLimitReached
              ? `Đã đạt tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú`
              : 'VD: Ăn sáng, Cà phê...'
          }
          className="input-luxury min-h-11 min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-base placeholder:text-[var(--muted)]/70 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:py-2 sm:text-sm"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={disabled || isLimitReached || !draft.trim()}
          aria-label="Thêm ghi chú nhanh"
          className="btn-luxury-secondary inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-1 rounded-xl px-3.5 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 dark:focus-visible:ring-accent-400"
        >
          <Plus className="h-4 w-4" />
          Thêm
        </button>
      </div>

      {displayedError && (
        <p role="alert" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
          {displayedError}
        </p>
      )}

      {value.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Danh sách ghi chú nhanh">
          {value.map((item, idx) => (
            <li
              key={`${item}-${idx}`}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] py-1 pr-1.5 pl-2.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <span className="truncate">{item}</span>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                disabled={disabled}
                aria-label={`Xóa ghi chú nhanh ${item}`}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 dark:focus-visible:ring-accent-400"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-[var(--muted)]">
          Chưa có ghi chú nhanh nào. Thêm để chọn nhanh khi ghi giao dịch.
        </p>
      )}
    </div>
  );
}
