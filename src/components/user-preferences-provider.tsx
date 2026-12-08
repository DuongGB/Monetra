'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTheme } from '@/components/theme-provider';
import { updatePreferencesAction } from '@/features/settings/actions';
import {
  type AccentColor,
  type UpdatePreferencesInput,
  type UserPreferencesDto,
  parseAccentColor,
} from '@/features/settings/schema';
import type { ActionResult } from '@/lib/result';

const ACCENT_STORAGE_KEY = 'monetra-accent';

type PreferenceField = keyof UserPreferencesDto;

function createInitialFieldReqIds(): Record<PreferenceField, number> {
  return {
    theme: 0,
    accentColor: 0,
    hideBalancesByDefault: 0,
    defaultWalletId: 0,
    defaultTransactionType: 0,
  };
}

function normalizePreferences(dto: UserPreferencesDto): UserPreferencesDto {
  return {
    ...dto,
    accentColor: parseAccentColor(dto.accentColor),
  };
}

function applyAccentColor(raw: AccentColor | string | null | undefined) {
  const accent = parseAccentColor(raw);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.accent = accent;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
    } catch {
      // Ignore storage write errors
    }
  }
}

export interface UserPreferencesContextValue {
  preferences: UserPreferencesDto;
  balancesHidden: boolean;
  setBalancesHidden: (hidden: boolean) => void;
  toggleBalancesHidden: () => void;
  updatePreferences: (patch: UpdatePreferencesInput) => Promise<ActionResult<UserPreferencesDto>>;
  isSaving: boolean;
}

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

interface UserPreferencesProviderProps {
  initialPreferences: UserPreferencesDto;
  children: React.ReactNode;
}

export function UserPreferencesProvider({
  initialPreferences,
  children,
}: UserPreferencesProviderProps) {
  const { setTheme } = useTheme();
  const [preferences, setPreferences] = useState<UserPreferencesDto>(() =>
    normalizePreferences(initialPreferences),
  );
  const [balancesHidden, setBalancesHiddenState] = useState<boolean>(
    initialPreferences.hideBalancesByDefault,
  );
  const [pendingCount, setPendingCount] = useState<number>(0);

  const preferencesRef = useRef<UserPreferencesDto>(preferences);
  const committedRef = useRef<UserPreferencesDto>(preferences);
  const balancesHiddenRef = useRef<boolean>(balancesHidden);
  const reqSeqRef = useRef<number>(0);
  const fieldReqIdRef = useRef<Record<PreferenceField, number>>(createInitialFieldReqIds());
  const committedReqIdRef = useRef<Record<PreferenceField, number>>(createInitialFieldReqIds());
  const balancesHiddenReqIdRef = useRef<number>(0);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    balancesHiddenRef.current = balancesHidden;
  }, [balancesHidden]);

  useEffect(() => {
    setTheme(preferences.theme);
  }, [preferences.theme, setTheme]);

  useEffect(() => {
    applyAccentColor(preferences.accentColor);
  }, [preferences.accentColor]);

  const setBalancesHidden = useCallback((hidden: boolean) => {
    balancesHiddenReqIdRef.current = ++reqSeqRef.current;
    balancesHiddenRef.current = hidden;
    setBalancesHiddenState(hidden);
  }, []);

  const toggleBalancesHidden = useCallback(() => {
    const next = !balancesHiddenRef.current;
    balancesHiddenReqIdRef.current = ++reqSeqRef.current;
    balancesHiddenRef.current = next;
    setBalancesHiddenState(next);
  }, []);

  const updatePreferences = useCallback(
    async (patch: UpdatePreferencesInput): Promise<ActionResult<UserPreferencesDto>> => {
      const reqId = ++reqSeqRef.current;
      const prev = preferencesRef.current;
      const prevBalancesHidden = balancesHiddenRef.current;

      const next: UserPreferencesDto = {
        ...prev,
        ...patch,
        accentColor: parseAccentColor(patch.accentColor ?? prev.accentColor),
      };

      if (patch.theme !== undefined) {
        fieldReqIdRef.current.theme = reqId;
        setTheme(patch.theme);
      }
      if (patch.accentColor !== undefined) {
        fieldReqIdRef.current.accentColor = reqId;
        applyAccentColor(next.accentColor);
      }
      if (patch.hideBalancesByDefault !== undefined) {
        fieldReqIdRef.current.hideBalancesByDefault = reqId;
        balancesHiddenReqIdRef.current = reqId;
        balancesHiddenRef.current = patch.hideBalancesByDefault;
        setBalancesHiddenState(patch.hideBalancesByDefault);
      }
      if (patch.defaultWalletId !== undefined) {
        fieldReqIdRef.current.defaultWalletId = reqId;
      }
      if (patch.defaultTransactionType !== undefined) {
        fieldReqIdRef.current.defaultTransactionType = reqId;
      }

      preferencesRef.current = next;
      setPreferences(next);

      const rollbackOwnedFields = () => {
        const committed = committedRef.current;
        const current = preferencesRef.current;
        const reverted: UserPreferencesDto = { ...current };
        let changed = false;

        if (patch.theme !== undefined && fieldReqIdRef.current.theme === reqId) {
          reverted.theme = committed.theme;
          setTheme(committed.theme);
          changed = true;
        }
        if (patch.accentColor !== undefined && fieldReqIdRef.current.accentColor === reqId) {
          reverted.accentColor = committed.accentColor;
          applyAccentColor(committed.accentColor);
          changed = true;
        }
        if (
          patch.hideBalancesByDefault !== undefined &&
          fieldReqIdRef.current.hideBalancesByDefault === reqId
        ) {
          reverted.hideBalancesByDefault = committed.hideBalancesByDefault;
          changed = true;
          if (balancesHiddenReqIdRef.current === reqId) {
            balancesHiddenRef.current = prevBalancesHidden;
            setBalancesHiddenState(prevBalancesHidden);
          }
        }
        if (
          patch.defaultWalletId !== undefined &&
          fieldReqIdRef.current.defaultWalletId === reqId
        ) {
          reverted.defaultWalletId = committed.defaultWalletId;
          changed = true;
        }
        if (
          patch.defaultTransactionType !== undefined &&
          fieldReqIdRef.current.defaultTransactionType === reqId
        ) {
          reverted.defaultTransactionType = committed.defaultTransactionType;
          changed = true;
        }

        if (changed) {
          preferencesRef.current = reverted;
          setPreferences(reverted);
        }
      };

      setPendingCount((count) => count + 1);
      try {
        const res = await updatePreferencesAction(patch);
        if (res.ok) {
          const normalized = normalizePreferences(res.data);
          const nextCommitted: UserPreferencesDto = { ...committedRef.current };
          const merged: UserPreferencesDto = { ...preferencesRef.current };
          let changed = false;

          if (patch.theme !== undefined) {
            if (reqId > committedReqIdRef.current.theme) {
              committedReqIdRef.current.theme = reqId;
              nextCommitted.theme = normalized.theme;
            }
            if (fieldReqIdRef.current.theme === reqId) {
              merged.theme = normalized.theme;
              changed = true;
            }
          }
          if (patch.accentColor !== undefined) {
            if (reqId > committedReqIdRef.current.accentColor) {
              committedReqIdRef.current.accentColor = reqId;
              nextCommitted.accentColor = normalized.accentColor;
            }
            if (fieldReqIdRef.current.accentColor === reqId) {
              merged.accentColor = normalized.accentColor;
              changed = true;
            }
          }
          if (patch.hideBalancesByDefault !== undefined) {
            if (reqId > committedReqIdRef.current.hideBalancesByDefault) {
              committedReqIdRef.current.hideBalancesByDefault = reqId;
              nextCommitted.hideBalancesByDefault = normalized.hideBalancesByDefault;
            }
            if (fieldReqIdRef.current.hideBalancesByDefault === reqId) {
              merged.hideBalancesByDefault = normalized.hideBalancesByDefault;
              changed = true;
            }
          }
          if (patch.defaultWalletId !== undefined) {
            if (reqId > committedReqIdRef.current.defaultWalletId) {
              committedReqIdRef.current.defaultWalletId = reqId;
              nextCommitted.defaultWalletId = normalized.defaultWalletId;
            }
            if (fieldReqIdRef.current.defaultWalletId === reqId) {
              merged.defaultWalletId = normalized.defaultWalletId;
              changed = true;
            }
          }
          if (patch.defaultTransactionType !== undefined) {
            if (reqId > committedReqIdRef.current.defaultTransactionType) {
              committedReqIdRef.current.defaultTransactionType = reqId;
              nextCommitted.defaultTransactionType = normalized.defaultTransactionType;
            }
            if (fieldReqIdRef.current.defaultTransactionType === reqId) {
              merged.defaultTransactionType = normalized.defaultTransactionType;
              changed = true;
            }
          }

          committedRef.current = nextCommitted;
          if (changed) {
            preferencesRef.current = merged;
            setPreferences(merged);
          }
          return { ok: true, data: normalized };
        }

        rollbackOwnedFields();
        return res;
      } catch {
        rollbackOwnedFields();
        return {
          ok: false,
          error: {
            code: 'INTERNAL',
            message: 'Không thể lưu tùy chọn. Vui lòng thử lại.',
          },
        };
      } finally {
        setPendingCount((count) => Math.max(0, count - 1));
      }
    },
    [setTheme],
  );

  const isSaving = pendingCount > 0;

  const value = useMemo<UserPreferencesContextValue>(
    () => ({
      preferences,
      balancesHidden,
      setBalancesHidden,
      toggleBalancesHidden,
      updatePreferences,
      isSaving,
    }),
    [
      preferences,
      balancesHidden,
      setBalancesHidden,
      toggleBalancesHidden,
      updatePreferences,
      isSaving,
    ],
  );

  return (
    <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>
  );
}

export function useUserPreferences(): UserPreferencesContextValue {
  const ctx = useContext(UserPreferencesContext);
  if (!ctx) {
    throw new Error('useUserPreferences must be used within UserPreferencesProvider');
  }
  return ctx;
}

export function useOptionalUserPreferences(): UserPreferencesContextValue | null {
  return useContext(UserPreferencesContext);
}
