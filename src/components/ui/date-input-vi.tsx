'use client';

import { Calendar, X } from 'lucide-react';
import { useState } from 'react';
import {
  formatLocalDateTimeVi,
  formatYmdVi,
  formatYmVi,
  parseDateTimeViToLocalIso,
  parseDateViToYmd,
  parseMonthViToYm,
} from '@/lib/date';

const BASE_INPUT_CLASS =
  'min-h-11 w-full rounded-xl border border-stone-300 bg-white py-2 pr-10 pl-3 text-base text-stone-900 tabular-nums placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:min-h-0 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400';

function tryShowPicker(input: HTMLInputElement) {
  if (typeof input.showPicker === 'function') {
    try {
      input.showPicker();
    } catch {
      // Native tap/click handles opening on iOS Safari and browsers without showPicker
    }
  }
}

interface DateInputViProps {
  name: string;
  ariaLabel: string;
  defaultValue?: string; // YYYY-MM-DD
  required?: boolean;
  className?: string;
}

export function DateInputVi({
  name,
  ariaLabel,
  defaultValue = '',
  required = false,
  className = '',
}: DateInputViProps) {
  const [ymd, setYmd] = useState(defaultValue);
  const [text, setText] = useState(() => (defaultValue ? formatYmdVi(defaultValue) : ''));

  function handleTextChange(next: string) {
    setText(next);
    const parsed = parseDateViToYmd(next);
    setYmd(parsed ?? '');
  }

  function handleBlur() {
    if (ymd) {
      setText(formatYmdVi(ymd));
    }
  }

  function handlePickerChange(nextYmd: string) {
    setYmd(nextYmd);
    setText(nextYmd ? formatYmdVi(nextYmd) : '');
  }

  return (
    <div className={`relative w-full sm:w-40 ${className}`}>
      <input type="hidden" name={name} value={ymd} />
      <input
        type="text"
        aria-label={ariaLabel}
        placeholder="dd/mm/yyyy"
        required={required}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={`${BASE_INPUT_CLASS} py-1.5 dark:bg-stone-900`}
      />
      <div className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100">
        <Calendar aria-hidden="true" className="h-4 w-4" />
        <input
          type="date"
          aria-label={`Chọn lịch ${ariaLabel}`}
          value={ymd}
          onClick={(e) => tryShowPicker(e.currentTarget)}
          onChange={(e) => handlePickerChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}

interface DateTimeInputViProps {
  id?: string;
  value: string; // YYYY-MM-DDTHH:mm or ''
  onChange: (nextLocalIso: string) => void;
  required?: boolean;
  className?: string;
}

export function DateTimeInputVi({
  id,
  value,
  onChange,
  required = false,
  className = '',
}: DateTimeInputViProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const displayText = draft ?? (value ? formatLocalDateTimeVi(value) : '');

  function handleTextChange(next: string) {
    setDraft(next);
    const parsed = parseDateTimeViToLocalIso(next);
    onChange(parsed ?? '');
  }

  function handleBlur() {
    if (value) {
      setDraft(null);
    }
  }

  function handlePickerChange(nextLocalIso: string) {
    setDraft(null);
    const trimmed = nextLocalIso.trim();
    if (!trimmed) {
      onChange('');
      return;
    }
    const normalized = trimmed.slice(0, 16);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)) {
      onChange(normalized);
    }
  }

  return (
    <div className={`relative w-full ${className}`}>
      <input
        id={id}
        type="text"
        placeholder="dd/mm/yyyy HH:mm"
        required={required}
        value={displayText}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={BASE_INPUT_CLASS}
      />
      <div className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100">
        <Calendar aria-hidden="true" className="h-4 w-4" />
        <input
          type="datetime-local"
          aria-label="Chọn ngày và giờ"
          value={value}
          onClick={(e) => tryShowPicker(e.currentTarget)}
          onChange={(e) => handlePickerChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}

interface MonthInputViProps {
  ariaLabel: string;
  value: string; // YYYY-MM or ''
  onChange: (nextYm: string) => void;
  className?: string;
}

export function MonthInputVi({ ariaLabel, value, onChange, className = '' }: MonthInputViProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const displayText = draft ?? (value ? formatYmVi(value) : '');

  function handleTextChange(next: string) {
    setDraft(next);
    const trimmed = next.trim();
    if (!trimmed) {
      onChange('');
      return;
    }
    const parsed = parseMonthViToYm(trimmed);
    if (parsed) {
      onChange(parsed);
    }
  }

  function handleBlur() {
    setDraft(null);
  }

  function handlePickerChange(nextYm: string) {
    setDraft(null);
    onChange(nextYm);
  }

  function handleClear() {
    setDraft(null);
    onChange('');
  }

  return (
    <div className={`relative w-full ${className}`}>
      <input
        type="text"
        aria-label={ariaLabel}
        placeholder="Tháng"
        value={displayText}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={`${BASE_INPUT_CLASS} ${value ? 'pr-16' : 'pr-10'}`}
      />
      <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa lọc tháng"
            className="flex h-7 w-7 touch-manipulation items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <div className="relative flex h-8 w-8 touch-manipulation items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100">
          <Calendar aria-hidden="true" className="h-4 w-4" />
          <input
            type="month"
            aria-label={`Chọn lịch ${ariaLabel}`}
            value={value}
            onClick={(e) => tryShowPicker(e.currentTarget)}
            onChange={(e) => handlePickerChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
      </div>
    </div>
  );
}
