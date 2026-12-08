'use client';

import { Check, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  addCategoryQuickNoteAction,
  removeCategoryQuickNoteAction,
} from '@/features/categories/actions';
import {
  MAX_QUICK_NOTES_PER_CATEGORY,
  MAX_QUICK_NOTE_LENGTH,
  appendQuickNote,
  hasQuickNote,
  isQuickNoteInTransactionNote,
} from '@/features/categories/quick-notes';

interface TransactionQuickNotesProps {
  categoryId: string;
  quickNotes: string[];
  currentNote: string;
  disabled?: boolean;
  onApplyNote: (nextNote: string) => void;
  onQuickNotesChange: (categoryId: string, nextQuickNotes: string[]) => void;
}

export function TransactionQuickNotes({
  categoryId,
  quickNotes,
  currentNote,
  disabled = false,
  onApplyNote,
  onQuickNotesChange,
}: TransactionQuickNotesProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [removingNote, setRemovingNote] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const isLimitReached = quickNotes.length >= MAX_QUICK_NOTES_PER_CATEGORY;
  const effectiveEditMode = editMode && quickNotes.length > 0;

  function closeAdd() {
    setAdding(false);
    setDraft('');
    setInlineError(null);
  }

  function handleSelectChip(chip: string) {
    if (disabled || effectiveEditMode) return;
    const result = appendQuickNote(currentNote, chip);
    if (result.status === 'added') {
      onApplyNote(result.next);
    } else if (result.status === 'too_long') {
      toast.error('Ghi chú đã đạt giới hạn 255 ký tự.');
    }
  }

  async function handleAddQuickNote() {
    if (disabled || savingAdd) return;
    setInlineError(null);

    const trimmed = draft.trim();
    if (!trimmed) {
      setInlineError('Vui lòng nhập nội dung ghi chú nhanh.');
      return;
    }
    if (trimmed.length > MAX_QUICK_NOTE_LENGTH) {
      setInlineError(`Mỗi ghi chú nhanh tối đa ${MAX_QUICK_NOTE_LENGTH} ký tự.`);
      return;
    }
    if (hasQuickNote(quickNotes, trimmed)) {
      setInlineError('Ghi chú nhanh này đã tồn tại.');
      return;
    }
    if (isLimitReached) {
      setInlineError(`Mỗi danh mục tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú nhanh.`);
      return;
    }

    setSavingAdd(true);
    try {
      const res = await addCategoryQuickNoteAction(categoryId, trimmed);
      if (!res.ok) {
        setInlineError(res.error.message);
        toast.error(res.error.message);
        return;
      }
      onQuickNotesChange(categoryId, res.data.quickNotes);
      closeAdd();
      toast.success('Đã thêm ghi chú nhanh.');
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setInlineError(msg);
      toast.error(msg);
    } finally {
      setSavingAdd(false);
    }
  }

  async function handleRemoveQuickNote(chip: string) {
    if (disabled || removingNote !== null) return;
    setRemovingNote(chip);
    try {
      const res = await removeCategoryQuickNoteAction(categoryId, chip);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      onQuickNotesChange(categoryId, res.data.quickNotes);
      if (res.data.quickNotes.length === 0) {
        setEditMode(false);
      }
      toast.success('Đã xóa ghi chú nhanh.');
    } catch {
      toast.error('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setRemovingNote(null);
    }
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {quickNotes.map((chip) => {
          const isApplied = isQuickNoteInTransactionNote(currentNote, chip);
          const isRemovingThis = removingNote === chip;

          if (effectiveEditMode) {
            return (
              <span
                key={chip}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-stone-200 bg-stone-50 py-1 pr-1 pl-2.5 text-xs font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200"
              >
                <span className="truncate">{chip}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveQuickNote(chip)}
                  disabled={disabled || removingNote !== null}
                  aria-label={`Xóa ghi chú nhanh ${chip}`}
                  className="inline-flex h-5 w-5 shrink-0 touch-manipulation items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/70 dark:hover:text-rose-300"
                >
                  <X className={`h-3 w-3 ${isRemovingThis ? 'animate-pulse' : ''}`} />
                </button>
              </span>
            );
          }

          return (
            <button
              key={chip}
              type="button"
              onClick={() => handleSelectChip(chip)}
              disabled={disabled}
              aria-pressed={isApplied}
              className={`max-w-full truncate touch-manipulation rounded-full border px-2.5 py-1 text-xs font-medium transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-60 dark:focus-visible:ring-accent-400 ${
                isApplied
                  ? 'border-accent-500/60 bg-accent-50 text-accent-800 dark:border-accent-500/50 dark:bg-accent-950/60 dark:text-accent-300'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800'
              }`}
            >
              {chip}
            </button>
          );
        })}

        {!adding && !isLimitReached && (
          <button
            type="button"
            onClick={() => {
              setEditMode(false);
              setInlineError(null);
              setAdding(true);
            }}
            disabled={disabled}
            className="inline-flex touch-manipulation items-center gap-1 rounded-full border border-dashed border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-500 transition-colors hover:border-accent-700/50 hover:text-accent-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 dark:border-stone-700 dark:text-stone-400 dark:hover:border-accent-400/50 dark:hover:text-accent-300 dark:focus-visible:ring-accent-400"
          >
            <Plus className="h-3 w-3" />
            {quickNotes.length === 0 ? 'Thêm ghi chú nhanh' : 'Thêm'}
          </button>
        )}

        {quickNotes.length > 0 && !adding && (
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            disabled={disabled || removingNote !== null}
            className="ml-auto touch-manipulation rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200 dark:focus-visible:ring-accent-400"
          >
            {effectiveEditMode ? 'Xong' : 'Sửa'}
          </button>
        )}
      </div>

      {adding && (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              maxLength={MAX_QUICK_NOTE_LENGTH}
              disabled={disabled || savingAdd}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (inlineError) setInlineError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAddQuickNote();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  closeAdd();
                }
              }}
              placeholder="Nhập ghi chú nhanh mới..."
              aria-label="Nội dung ghi chú nhanh mới"
              className="min-h-9 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400"
            />
            <button
              type="button"
              onClick={() => void handleAddQuickNote()}
              disabled={disabled || savingAdd || !draft.trim()}
              aria-label="Lưu ghi chú nhanh"
              className="inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl bg-accent-900 text-white transition-colors hover:bg-accent-950 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={closeAdd}
              disabled={savingAdd}
              aria-label="Hủy thêm ghi chú nhanh"
              className="inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-600 transition-colors hover:bg-stone-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 dark:focus-visible:ring-accent-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {inlineError && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {inlineError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
