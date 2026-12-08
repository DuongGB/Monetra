'use client';

import { Calendar, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  formatLocalDateTimeVi,
  formatYmdVi,
  formatYmVi,
  parseDateTimeViToLocalIso,
  parseDateViToYmd,
  parseMonthViToYm,
} from '@/lib/date';

const BASE_INPUT_CLASS =
  'min-h-11 w-full rounded-xl border border-stone-300 bg-white py-2 pr-10 pl-3 text-base text-stone-900 tabular-nums placeholder:text-stone-400 transition-colors focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 sm:min-h-0 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-emerald-400';

function triggerNativePicker(input: HTMLInputElement | null) {
  if (!input) return;
  if (typeof input.showPicker === 'function') {
    try {
      input.showPicker();
      return;
    } catch {
      // Fallback to focus/click below
    }
  }
  input.focus();
  input.click();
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
  const pickerRef = useRef<HTMLInputElement>(null);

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
        inputMode="numeric"
        aria-label={ariaLabel}
        placeholder="dd/mm/yyyy"
        required={required}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={`${BASE_INPUT_CLASS} py-1.5 dark:bg-stone-900`}
      />
      <button
        type="button"
        onClick={() => triggerNativePicker(pickerRef.current)}
        aria-label={`Chọn lịch ${ariaLabel}`}
        className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
      >
        <Calendar className="h-4 w-4" />
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={ymd}
        onChange={(e) => handlePickerChange(e.target.value)}
        className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
      />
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
  const [text, setText] = useState(() => (value ? formatLocalDateTimeVi(value) : ''));
  const pickerRef = useRef<HTMLInputElement>(null);

  function handleTextChange(next: string) {
    setText(next);
    const parsed = parseDateTimeViToLocalIso(next);
    onChange(parsed ?? '');
  }

  function handleBlur() {
    if (value) {
      setText(formatLocalDateTimeVi(value));
    }
  }

  function handlePickerChange(nextLocalIso: string) {
    onChange(nextLocalIso);
    setText(nextLocalIso ? formatLocalDateTimeVi(nextLocalIso) : '');
  }

  return (
    <div className={`relative w-full ${className}`}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy HH:mm"
        required={required}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={BASE_INPUT_CLASS}
      />
      <button
        type="button"
        onClick={() => triggerNativePicker(pickerRef.current)}
        aria-label="Chọn ngày và giờ"
        className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
      >
        <Calendar className="h-4 w-4" />
      </button>
      <input
        ref={pickerRef}
        type="datetime-local"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => handlePickerChange(e.target.value)}
        className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
      />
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
  const pickerRef = useRef<HTMLInputElement>(null);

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
        inputMode="numeric"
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
        <button
          type="button"
          onClick={() => triggerNativePicker(pickerRef.current)}
          aria-label={`Chọn lịch ${ariaLabel}`}
          className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
        >
          <Calendar className="h-4 w-4" />
        </button>
      </div>
      <input
        ref={pickerRef}
        type="month"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => handlePickerChange(e.target.value)}
        className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}
