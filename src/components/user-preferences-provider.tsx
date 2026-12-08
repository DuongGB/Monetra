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
  const [preferences, setPreferences] = useState<UserPreferencesDto>(() => ({
    ...initialPreferences,
    accentColor: parseAccentColor(initialPreferences.accentColor),
  }));
  const [balancesHidden, setBalancesHiddenState] = useState<boolean>(
    initialPreferences.hideBalancesByDefault,
  );
  const [pendingCount, setPendingCount] = useState<number>(0);

  const preferencesRef = useRef<UserPreferencesDto>(preferences);
  const balancesHiddenRef = useRef<boolean>(balancesHidden);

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
    balancesHiddenRef.current = hidden;
    setBalancesHiddenState(hidden);
  }, []);

  const toggleBalancesHidden = useCallback(() => {
    setBalancesHiddenState((prev) => {
      const next = !prev;
      balancesHiddenRef.current = next;
      return next;
    });
  }, []);

  const updatePreferences = useCallback(
    async (patch: UpdatePreferencesInput): Promise<ActionResult<UserPreferencesDto>> => {
      const prev = preferencesRef.current;
      const prevBalancesHidden = balancesHiddenRef.current;
      const next: UserPreferencesDto = {
        ...prev,
        ...patch,
        accentColor: parseAccentColor(patch.accentColor ?? prev.accentColor),
      };

      preferencesRef.current = next;
      setPreferences(next);

      if (patch.theme !== undefined) {
        setTheme(patch.theme);
      }
      if (patch.accentColor !== undefined) {
        applyAccentColor(next.accentColor);
      }
      if (patch.hideBalancesByDefault !== undefined) {
        balancesHiddenRef.current = patch.hideBalancesByDefault;
        setBalancesHiddenState(patch.hideBalancesByDefault);
      }

      setPendingCount((count) => count + 1);
      try {
        const res = await updatePreferencesAction(patch);
        if (res.ok) {
          const normalized: UserPreferencesDto = {
            ...res.data,
            accentColor: parseAccentColor(res.data.accentColor),
          };
          preferencesRef.current = normalized;
          setPreferences(normalized);
          return { ok: true, data: normalized };
        }

        preferencesRef.current = prev;
        setPreferences(prev);
        if (patch.theme !== undefined) {
          setTheme(prev.theme);
        }
        if (patch.accentColor !== undefined) {
          applyAccentColor(prev.accentColor);
        }
        if (patch.hideBalancesByDefault !== undefined) {
          balancesHiddenRef.current = prevBalancesHidden;
          setBalancesHiddenState(prevBalancesHidden);
        }
        return res;
      } catch {
        preferencesRef.current = prev;
        setPreferences(prev);
        if (patch.theme !== undefined) {
          setTheme(prev.theme);
        }
        if (patch.accentColor !== undefined) {
          applyAccentColor(prev.accentColor);
        }
        if (patch.hideBalancesByDefault !== undefined) {
          balancesHiddenRef.current = prevBalancesHidden;
          setBalancesHiddenState(prevBalancesHidden);
        }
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
