'use client';

import { Search, X } from 'lucide-react';
import { MonthInputVi } from '@/components/ui/date-input-vi';
import type { CategoryDto } from '@/features/categories/schema';
import { MAX_SEARCH_QUERY_LENGTH } from '@/features/transactions/filters';
import type { TransactionFilters } from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import type { FocusedFilterField } from './use-transaction-filters';

const FILTER_CONTROL_CLASS =
  'input-luxury min-h-11 w-full rounded-xl px-3.5 py-2 text-base sm:min-h-10 sm:text-sm';

const AMOUNT_ERROR_ID = 'amount-filter-error';

interface AmountInputProps {
  ariaLabel: string;
  placeholder: string;
  value: string;
  invalid: boolean;
  errorId?: string;
  onFocus: () => void;
  onBlur: () => void;
  onChange: (value: string) => void;
  onEnter: () => void;
}

function AmountInput({
  ariaLabel,
  placeholder,
  value,
  invalid,
  errorId,
  onFocus,
  onBlur,
  onChange,
  onEnter,
}: AmountInputProps) {
  return (
    <input
      type="text"
      aria-label={ariaLabel}
      aria-invalid={invalid}
      aria-describedby={invalid && errorId ? errorId : undefined}
      placeholder={placeholder}
      value={value}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onEnter();
        }
      }}
      className={`${FILTER_CONTROL_CLASS} tabular-nums`}
    />
  );
}

interface TransactionFilterBarProps {
  filters: TransactionFilters;
  activeWallets: WalletOptionDto[];
  archivedWallets: WalletOptionDto[];
  activeCategories: CategoryDto[];
  archivedCategories: CategoryDto[];
  searchInput: string;
  minInput: string;
  maxInput: string;
  amountError: string | null;
  minInvalid: boolean;
  maxInvalid: boolean;
  onFocusField: (field: FocusedFilterField) => void;
  onBlurField: (field: Exclude<FocusedFilterField, null>) => void;
  onSearchChange: (value: string) => void;
  onSearchCommit: (value: string) => void;
  onSearchClear: () => void;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
  onAmountCommit: (min: string, max: string) => void;
  onSelectFilter: (key: 'month' | 'walletId' | 'categoryId' | 'type', value: string) => void;
}

export function TransactionFilterBar({
  filters,
  activeWallets,
  archivedWallets,
  activeCategories,
  archivedCategories,
  searchInput,
  minInput,
  maxInput,
  amountError,
  minInvalid,
  maxInvalid,
  onFocusField,
  onBlurField,
  onSearchChange,
  onSearchCommit,
  onSearchClear,
  onMinChange,
  onMaxChange,
  onAmountCommit,
  onSelectFilter,
}: TransactionFilterBarProps) {
  return (
    <section className="card-surface space-y-2.5 rounded-2xl border border-[var(--border)] p-3.5 sm:space-y-3 sm:p-4">
      <div className="space-y-1.5">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <div className="relative col-span-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              type="search"
              aria-label="Tìm theo ghi chú"
              placeholder="Tìm theo ghi chú..."
              value={searchInput}
              maxLength={MAX_SEARCH_QUERY_LENGTH}
              onFocus={() => onFocusField('search')}
              onBlur={() => onBlurField('search')}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onSearchCommit(searchInput);
                }
              }}
              className={`${FILTER_CONTROL_CLASS} pl-10 ${searchInput ? 'pr-9' : ''} [&::-webkit-search-cancel-button]:hidden`}
            />
            {searchInput && (
              <button
                type="button"
                onClick={onSearchClear}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <AmountInput
            ariaLabel="Số tiền từ"
            placeholder="Từ (vd: 500k)"
            value={minInput}
            invalid={minInvalid}
            errorId={amountError ? AMOUNT_ERROR_ID : undefined}
            onFocus={() => onFocusField('min')}
            onBlur={() => {
              onBlurField('min');
              onAmountCommit(minInput, maxInput);
            }}
            onChange={onMinChange}
            onEnter={() => onAmountCommit(minInput, maxInput)}
          />
          <AmountInput
            ariaLabel="Số tiền đến"
            placeholder="Đến (vd: 2tr)"
            value={maxInput}
            invalid={maxInvalid}
            errorId={amountError ? AMOUNT_ERROR_ID : undefined}
            onFocus={() => onFocusField('max')}
            onBlur={() => {
              onBlurField('max');
              onAmountCommit(minInput, maxInput);
            }}
            onChange={onMaxChange}
            onEnter={() => onAmountCommit(minInput, maxInput)}
          />
        </div>
        {amountError && (
          <p
            id={AMOUNT_ERROR_ID}
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400"
          >
            {amountError}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        <MonthInputVi
          ariaLabel="Lọc theo tháng"
          value={filters.month ?? ''}
          onChange={(nextYm) => onSelectFilter('month', nextYm)}
        />
        <select
          aria-label="Lọc theo ví"
          value={filters.walletId ?? ''}
          onChange={(e) => onSelectFilter('walletId', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả ví</option>
          {archivedWallets.length > 0 ? (
            <>
              <optgroup label="Đang dùng">
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Đã lưu trữ">
                {archivedWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} (Đã lưu trữ)
                  </option>
                ))}
              </optgroup>
            </>
          ) : (
            activeWallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))
          )}
        </select>
        <select
          aria-label="Lọc theo danh mục"
          value={filters.categoryId ?? ''}
          onChange={(e) => onSelectFilter('categoryId', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả danh mục</option>
          {archivedCategories.length > 0 ? (
            <>
              <optgroup label="Đang dùng">
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Đã lưu trữ">
                {archivedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Đã lưu trữ)
                  </option>
                ))}
              </optgroup>
            </>
          ) : (
            activeCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))
          )}
        </select>
        <select
          aria-label="Lọc theo loại"
          value={filters.type ?? ''}
          onChange={(e) => onSelectFilter('type', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả loại</option>
          <option value="expense">Chi tiêu</option>
          <option value="income">Thu nhập</option>
          <option value="transfer">Chuyển ví</option>
        </select>
      </div>
    </section>
  );
}
