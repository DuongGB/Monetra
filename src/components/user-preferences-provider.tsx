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
  ACCENT_COLORS,
  type AccentColor,
  type UpdatePreferencesInput,
  type UserPreferencesDto,
  parseAccentColor,
} from '@/features/settings/schema';
import { applyAccentVariables } from '@/lib/accent-palettes';
import type { ActionResult } from '@/lib/result';

const ACCENT_STORAGE_KEY = 'monetra-accent';

type PreferenceField = keyof UserPreferencesDto;

function createInitialFieldCounts(): Record<PreferenceField, number> {
  return {
    theme: 0,
    accentColor: 0,
    hideBalancesByDefault: 0,
    defaultWalletId: 0,
    defaultTransactionType: 0,
  };
}

function arePreferencesEqual(a: UserPreferencesDto, b: UserPreferencesDto): boolean {
  return (
    a.theme === b.theme &&
    a.accentColor === b.accentColor &&
    a.hideBalancesByDefault === b.hideBalancesByDefault &&
    a.defaultWalletId === b.defaultWalletId &&
    a.defaultTransactionType === b.defaultTransactionType
  );
}

function normalizePreferences(dto: UserPreferencesDto): UserPreferencesDto {
  return {
    ...dto,
    accentColor: parseAccentColor(dto.accentColor),
  };
}

function applyAccentColor(raw: AccentColor | string | null | undefined, isDark?: boolean) {
  const accent = parseAccentColor(raw);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.accent = accent;
    for (const color of ACCENT_COLORS) {
      root.classList.remove(`accent-${color}`);
    }
    root.classList.add(`accent-${accent}`);
    applyAccentVariables(root, accent, isDark ?? root.classList.contains('dark'));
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
  const { theme, setTheme, resolvedTheme } = useTheme();
  const resolvedThemeRef = useRef(resolvedTheme);
  const normalizedInitial = normalizePreferences(initialPreferences);
  const [prevInitial, setPrevInitial] = useState<UserPreferencesDto>(normalizedInitial);
  const [preferences, setPreferences] = useState<UserPreferencesDto>(normalizedInitial);
  const [balancesHidden, setBalancesHiddenState] = useState<boolean>(
    normalizedInitial.hideBalancesByDefault,
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [inFlightFields, setInFlightFields] =
    useState<Record<PreferenceField, number>>(createInitialFieldCounts);

  if (!arePreferencesEqual(prevInitial, normalizedInitial)) {
    setPrevInitial(normalizedInitial);
    setPreferences((current) => {
      const next: UserPreferencesDto = { ...current };
      let changed = false;

      if (inFlightFields.theme === 0 && current.theme !== normalizedInitial.theme) {
        next.theme = normalizedInitial.theme;
        changed = true;
      }
      if (
        inFlightFields.accentColor === 0 &&
        current.accentColor !== normalizedInitial.accentColor
      ) {
        next.accentColor = normalizedInitial.accentColor;
        changed = true;
      }
      if (
        inFlightFields.hideBalancesByDefault === 0 &&
        current.hideBalancesByDefault !== normalizedInitial.hideBalancesByDefault
      ) {
        next.hideBalancesByDefault = normalizedInitial.hideBalancesByDefault;
        changed = true;
      }
      if (
        inFlightFields.defaultWalletId === 0 &&
        current.defaultWalletId !== normalizedInitial.defaultWalletId
      ) {
        next.defaultWalletId = normalizedInitial.defaultWalletId;
        changed = true;
      }
      if (
        inFlightFields.defaultTransactionType === 0 &&
        current.defaultTransactionType !== normalizedInitial.defaultTransactionType
      ) {
        next.defaultTransactionType = normalizedInitial.defaultTransactionType;
        changed = true;
      }

      return changed ? next : current;
    });
  }

  const preferencesRef = useRef<UserPreferencesDto>(preferences);
  const committedRef = useRef<UserPreferencesDto>(preferences);
  const balancesHiddenRef = useRef<boolean>(balancesHidden);
  const reqSeqRef = useRef<number>(0);
  const fieldReqIdRef = useRef<Record<PreferenceField, number>>(createInitialFieldCounts());
  const committedReqIdRef = useRef<Record<PreferenceField, number>>(createInitialFieldCounts());
  const inFlightFieldsRef = useRef<Record<PreferenceField, number>>(createInitialFieldCounts());
  const balancesHiddenReqIdRef = useRef<number>(0);

  const initialTheme = normalizedInitial.theme;
  const initialAccentColor = normalizedInitial.accentColor;
  const initialHideBalances = normalizedInitial.hideBalancesByDefault;
  const initialDefaultWalletId = normalizedInitial.defaultWalletId;
  const initialDefaultTxType = normalizedInitial.defaultTransactionType;

  useEffect(() => {
    const nextCommitted: UserPreferencesDto = { ...committedRef.current };
    if (inFlightFieldsRef.current.theme === 0) {
      nextCommitted.theme = initialTheme;
    }
    if (inFlightFieldsRef.current.accentColor === 0) {
      nextCommitted.accentColor = initialAccentColor;
    }
    if (inFlightFieldsRef.current.hideBalancesByDefault === 0) {
      nextCommitted.hideBalancesByDefault = initialHideBalances;
    }
    if (inFlightFieldsRef.current.defaultWalletId === 0) {
      nextCommitted.defaultWalletId = initialDefaultWalletId;
    }
    if (inFlightFieldsRef.current.defaultTransactionType === 0) {
      nextCommitted.defaultTransactionType = initialDefaultTxType;
    }
    committedRef.current = nextCommitted;
  }, [
    initialTheme,
    initialAccentColor,
    initialHideBalances,
    initialDefaultWalletId,
    initialDefaultTxType,
  ]);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    balancesHiddenRef.current = balancesHidden;
  }, [balancesHidden]);

  useEffect(() => {
    resolvedThemeRef.current = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    if (theme !== preferences.theme) {
      setTheme(preferences.theme);
    }
  }, [preferences.theme, theme, setTheme]);

  useEffect(() => {
    applyAccentColor(preferences.accentColor, resolvedTheme === 'dark');
  }, [preferences.accentColor, resolvedTheme]);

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

      const next: UserPreferencesDto = {
        ...prev,
        ...patch,
        accentColor: parseAccentColor(patch.accentColor ?? prev.accentColor),
      };

      const patchedFields: PreferenceField[] = [];
      if (patch.theme !== undefined) {
        patchedFields.push('theme');
        fieldReqIdRef.current.theme = reqId;
        setTheme(patch.theme);
      }
      if (patch.accentColor !== undefined) {
        patchedFields.push('accentColor');
        fieldReqIdRef.current.accentColor = reqId;
        applyAccentColor(next.accentColor, resolvedThemeRef.current === 'dark');
      }
      if (patch.hideBalancesByDefault !== undefined) {
        patchedFields.push('hideBalancesByDefault');
        fieldReqIdRef.current.hideBalancesByDefault = reqId;
        balancesHiddenReqIdRef.current = reqId;
        balancesHiddenRef.current = patch.hideBalancesByDefault;
        setBalancesHiddenState(patch.hideBalancesByDefault);
      }
      if (patch.defaultWalletId !== undefined) {
        patchedFields.push('defaultWalletId');
        fieldReqIdRef.current.defaultWalletId = reqId;
      }
      if (patch.defaultTransactionType !== undefined) {
        patchedFields.push('defaultTransactionType');
        fieldReqIdRef.current.defaultTransactionType = reqId;
      }

      for (const field of patchedFields) {
        inFlightFieldsRef.current[field] += 1;
      }
      if (patchedFields.length > 0) {
        setInFlightFields((prevCounts) => {
          const nextCounts = { ...prevCounts };
          for (const field of patchedFields) {
            nextCounts[field] += 1;
          }
          return nextCounts;
        });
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
          applyAccentColor(committed.accentColor, resolvedThemeRef.current === 'dark');
          changed = true;
        }
        if (
          patch.hideBalancesByDefault !== undefined &&
          fieldReqIdRef.current.hideBalancesByDefault === reqId
        ) {
          reverted.hideBalancesByDefault = committed.hideBalancesByDefault;
          changed = true;
          if (balancesHiddenReqIdRef.current === reqId) {
            balancesHiddenRef.current = committed.hideBalancesByDefault;
            setBalancesHiddenState(committed.hideBalancesByDefault);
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
          } else if (
            normalized.defaultWalletId === null &&
            inFlightFieldsRef.current.defaultWalletId === 0 &&
            fieldReqIdRef.current.defaultWalletId < reqId &&
            (nextCommitted.defaultWalletId !== null || merged.defaultWalletId !== null)
          ) {
            nextCommitted.defaultWalletId = null;
            if (merged.defaultWalletId !== null) {
              merged.defaultWalletId = null;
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
        for (const field of patchedFields) {
          inFlightFieldsRef.current[field] = Math.max(0, inFlightFieldsRef.current[field] - 1);
        }
        if (patchedFields.length > 0) {
          setInFlightFields((prevCounts) => {
            const nextCounts = { ...prevCounts };
            for (const field of patchedFields) {
              nextCounts[field] = Math.max(0, nextCounts[field] - 1);
            }
            return nextCounts;
          });
        }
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
