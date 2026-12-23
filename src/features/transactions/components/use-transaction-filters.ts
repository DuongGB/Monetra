'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { normalizeSearchQuery } from '@/features/transactions/filters';
import type { TransactionFilters } from '@/features/transactions/schema';
import { formatVndInput, parseVndInput } from '@/lib/money';

const SEARCH_DEBOUNCE_MS = 300;
const AMOUNT_DEBOUNCE_MS = 400;
const PENDING_NAV_TIMEOUT_MS = 5000;
const INVALID_AMOUNT_ERROR = 'Số tiền không hợp lệ (vd: 500k, 1.5tr, 500.000)';
const INVERTED_AMOUNT_ERROR = "Số tiền 'Từ' không được lớn hơn 'Đến'";

export type FocusedFilterField = 'search' | 'min' | 'max' | null;

function parseOptionalAmount(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;
  return parseVndInput(trimmed);
}

type AmountRangeValidation =
  | {
      ok: true;
      minAmount: number | undefined;
      maxAmount: number | undefined;
      minInvalid: false;
      maxInvalid: false;
    }
  | {
      ok: false;
      error: string;
      minInvalid: boolean;
      maxInvalid: boolean;
    };

function validateAndParseAmountRange(rawMin: string, rawMax: string): AmountRangeValidation {
  const minAmount = parseOptionalAmount(rawMin);
  const maxAmount = parseOptionalAmount(rawMax);
  const minInvalid = minAmount === null;
  const maxInvalid = maxAmount === null;

  if (minInvalid || maxInvalid) {
    return { ok: false, error: INVALID_AMOUNT_ERROR, minInvalid, maxInvalid };
  }

  if (minAmount !== undefined && maxAmount !== undefined && minAmount > maxAmount) {
    return { ok: false, error: INVERTED_AMOUNT_ERROR, minInvalid: true, maxInvalid: true };
  }

  return { ok: true, minAmount, maxAmount, minInvalid: false, maxInvalid: false };
}

export function serializeTransactionFilters(f: TransactionFilters): string {
  const params = new URLSearchParams();
  if (f.month) params.set('month', f.month);
  if (f.walletId) params.set('walletId', f.walletId);
  if (f.categoryId) params.set('categoryId', f.categoryId);
  if (f.type) params.set('type', f.type);
  if (f.q) params.set('q', f.q);
  if (f.minAmount !== undefined) params.set('minAmount', String(f.minAmount));
  if (f.maxAmount !== undefined) params.set('maxAmount', String(f.maxAmount));
  return params.toString();
}

export function useTransactionFilters(filters: TransactionFilters) {
  const router = useRouter();
  const [prevFilters, setPrevFilters] = useState(filters);
  const [searchInput, setSearchInput] = useState(filters.q ?? '');
  const [minInput, setMinInput] = useState(() => formatVndInput(filters.minAmount));
  const [maxInput, setMaxInput] = useState(() => formatVndInput(filters.maxAmount));
  const [amountError, setAmountError] = useState<string | null>(null);
  const [minInvalid, setMinInvalid] = useState(false);
  const [maxInvalid, setMaxInvalid] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusedFilterField>(null);

  const filtersRef = useRef(filters);
  const pendingQsRef = useRef<string | null>(null);
  const supersededQsRef = useRef<Set<string>>(new Set());
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const amountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearPendingTimer() {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }

  useEffect(() => {
    const clearPending = () => {
      if (pendingTimerRef.current) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingQsRef.current = null;
      supersededQsRef.current.clear();
      filtersRef.current = filters;
    };

    const incomingQs = serializeTransactionFilters(filters);
    if (incomingQs === pendingQsRef.current) {
      clearPending();
      return;
    }
    if (pendingQsRef.current !== null && supersededQsRef.current.has(incomingQs)) {
      supersededQsRef.current.delete(incomingQs);
      return;
    }
    clearPending();
  }, [filters]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (amountTimerRef.current) clearTimeout(amountTimerRef.current);
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, []);

  if (filters !== prevFilters) {
    setPrevFilters(filters);
    if (
      focusedField !== 'search' &&
      filters.q !== prevFilters.q &&
      normalizeSearchQuery(searchInput) !== filters.q
    ) {
      setSearchInput(filters.q ?? '');
    }
    let nextMin = minInput;
    let nextMax = maxInput;
    let amountSynced = false;
    if (
      focusedField !== 'min' &&
      filters.minAmount !== prevFilters.minAmount &&
      parseOptionalAmount(minInput) !== filters.minAmount
    ) {
      nextMin = formatVndInput(filters.minAmount);
      setMinInput(nextMin);
      amountSynced = true;
    }
    if (
      focusedField !== 'max' &&
      filters.maxAmount !== prevFilters.maxAmount &&
      parseOptionalAmount(maxInput) !== filters.maxAmount
    ) {
      nextMax = formatVndInput(filters.maxAmount);
      setMaxInput(nextMax);
      amountSynced = true;
    }
    if (amountSynced) {
      const check = validateAndParseAmountRange(nextMin, nextMax);
      setAmountError(check.ok ? null : check.error);
      setMinInvalid(check.minInvalid);
      setMaxInvalid(check.maxInvalid);
    }
  }

  const hasFilters = Boolean(
    filters.month ||
      filters.walletId ||
      filters.categoryId ||
      filters.type ||
      filters.q ||
      filters.minAmount !== undefined ||
      filters.maxAmount !== undefined,
  );

  function schedulePendingReset() {
    clearPendingTimer();
    pendingTimerRef.current = setTimeout(() => {
      pendingTimerRef.current = null;
      pendingQsRef.current = null;
      supersededQsRef.current.clear();
    }, PENDING_NAV_TIMEOUT_MS);
  }

  function navigateWithFilters(nextFilters: TransactionFilters, mode: 'push' | 'replace') {
    const currentQs = serializeTransactionFilters(filtersRef.current);
    const nextQs = serializeTransactionFilters(nextFilters);
    if (nextQs === currentQs) return;
    if (pendingQsRef.current !== null && pendingQsRef.current !== nextQs) {
      supersededQsRef.current.add(pendingQsRef.current);
    }
    pendingQsRef.current = nextQs;
    filtersRef.current = nextFilters;
    schedulePendingReset();
    const href = nextQs ? `/transactions?${nextQs}` : '/transactions';
    if (mode === 'replace') {
      router.replace(href, { scroll: false });
    } else {
      router.push(href);
    }
  }

  function updateFilter(key: 'month' | 'walletId' | 'categoryId' | 'type', value: string) {
    navigateWithFilters({ ...filtersRef.current, [key]: value || undefined }, 'push');
  }

  function clearSearchTimer() {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
  }

  function clearAmountTimer() {
    if (amountTimerRef.current) {
      clearTimeout(amountTimerRef.current);
      amountTimerRef.current = null;
    }
  }

  function commitSearch(rawValue: string) {
    clearSearchTimer();
    navigateWithFilters(
      { ...filtersRef.current, q: normalizeSearchQuery(rawValue) },
      'replace',
    );
  }

  function handleSearchChange(nextValue: string) {
    setSearchInput(nextValue);
    clearSearchTimer();
    searchTimerRef.current = setTimeout(() => {
      searchTimerRef.current = null;
      navigateWithFilters(
        { ...filtersRef.current, q: normalizeSearchQuery(nextValue) },
        'replace',
      );
    }, SEARCH_DEBOUNCE_MS);
  }

  function clearSearch() {
    setSearchInput('');
    commitSearch('');
  }

  function commitAmountRange(rawMin: string, rawMax: string) {
    clearAmountTimer();
    const parsed = validateAndParseAmountRange(rawMin, rawMax);
    if (!parsed.ok) {
      setAmountError(parsed.error);
      setMinInvalid(parsed.minInvalid);
      setMaxInvalid(parsed.maxInvalid);
      return;
    }
    setAmountError(null);
    setMinInvalid(false);
    setMaxInvalid(false);
    navigateWithFilters(
      {
        ...filtersRef.current,
        minAmount: parsed.minAmount,
        maxAmount: parsed.maxAmount,
      },
      'replace',
    );
  }

  function scheduleAmountCommit(nextMin: string, nextMax: string) {
    clearAmountTimer();
    const preview = validateAndParseAmountRange(nextMin, nextMax);
    if (preview.ok) {
      setAmountError(null);
      setMinInvalid(false);
      setMaxInvalid(false);
    }
    amountTimerRef.current = setTimeout(() => {
      amountTimerRef.current = null;
      commitAmountRange(nextMin, nextMax);
    }, AMOUNT_DEBOUNCE_MS);
  }

  function handleMinChange(nextValue: string) {
    setMinInput(nextValue);
    scheduleAmountCommit(nextValue, maxInput);
  }

  function handleMaxChange(nextValue: string) {
    setMaxInput(nextValue);
    scheduleAmountCommit(minInput, nextValue);
  }

  function clearAllFilters() {
    clearSearchTimer();
    clearAmountTimer();
    setSearchInput('');
    setMinInput('');
    setMaxInput('');
    setAmountError(null);
    setMinInvalid(false);
    setMaxInvalid(false);
    if (pendingQsRef.current !== null && pendingQsRef.current !== '') {
      supersededQsRef.current.add(pendingQsRef.current);
    }
    pendingQsRef.current = '';
    filtersRef.current = {};
    schedulePendingReset();
    router.push('/transactions');
  }

  return {
    hasFilters,
    searchInput,
    minInput,
    maxInput,
    amountError,
    minInvalid,
    maxInvalid,
    setFocusedField,
    updateFilter,
    handleSearchChange,
    commitSearch,
    clearSearch,
    handleMinChange,
    handleMaxChange,
    commitAmountRange,
    clearAllFilters,
  };
}
