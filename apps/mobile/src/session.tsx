import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import {
  ApiError,
  apiOrigin,
  apiRequest,
  authClient,
  loadOverview,
  type RequestApi,
} from './client';
import type { Overview } from './contract';

interface Account {
  id: string;
  name: string;
  email: string;
}

interface SessionContext {
  account: Account | null | undefined;
  sessionError: string | null;
  verifySession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  request: RequestApi;
  overview: Overview | null;
  overviewError: string | null;
  overviewLoading: boolean;
  refreshVersion: number;
  refresh: () => void;
}

const Context = createContext<SessionContext | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>();
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const authGeneration = useRef(0);
  const activeAccount = useRef<Account | null>(null);
  const changingAccount = useRef(false);
  const refresh = useCallback(() => setRefreshVersion((version) => version + 1), []);

  const acceptAccount = useCallback((next: Account | null) => {
    if (activeAccount.current?.id !== next?.id || next === null) {
      authGeneration.current += 1;
      setOverview(null);
      setOverviewError(null);
      setOverviewLoading(false);
    }
    activeAccount.current = next;
    setAccount(next);
  }, []);

  const verifySession = useCallback(async () => {
    if (!apiOrigin || changingAccount.current) return;
    const generation = authGeneration.current;
    setSessionError(null);
    try {
      const { data, error } = await authClient.getSession({ query: { disableCookieCache: true } });
      if (generation !== authGeneration.current) return;
      if (error && error.status !== 401) throw new Error(error.message);
      if (!data?.user && (await authClient.getCookie()))
        await authClient.signOut().catch(() => undefined);
      if (generation !== authGeneration.current) return;
      acceptAccount(data?.user ?? null);
      if (data?.user) refresh();
    } catch {
      if (generation !== authGeneration.current) return;
      if (activeAccount.current) refresh();
      else setSessionError('Không thể kết nối với Monetra. Vui lòng thử lại.');
    }
  }, [acceptAccount, refresh]);

  useEffect(() => {
    void verifySession();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void verifySession();
    });
    return () => subscription.remove();
  }, [verifySession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      changingAccount.current = true;
      authGeneration.current += 1;
      try {
        const { data, error } = await authClient.signIn.email({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error?.status === 429)
          throw new Error('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.');
        if (error?.status === 401 || error?.status === 400)
          throw new Error('Email hoặc mật khẩu không đúng.');
        if (!data?.user)
          throw new Error('Không thể đăng nhập. Vui lòng kiểm tra kết nối rồi thử lại.');
        if (!(await authClient.getCookie()))
          throw new Error('Không thể lưu phiên đăng nhập. Vui lòng thử lại.');
        acceptAccount(data.user);
        refresh();
      } finally {
        changingAccount.current = false;
      }
    },
    [acceptAccount, refresh],
  );

  const signOut = useCallback(async () => {
    if (changingAccount.current) return;
    changingAccount.current = true;
    authGeneration.current += 1;
    try {
      await authClient.signOut();
    } finally {
      acceptAccount(null);
      changingAccount.current = false;
    }
  }, [acceptAccount]);

  const request = useCallback(
    async <T,>(path: string, options?: RequestInit): Promise<T> => {
      const generation = authGeneration.current;
      try {
        const result = await apiRequest<T>(path, options);
        if (generation !== authGeneration.current)
          throw new ApiError('Phiên đăng nhập đã thay đổi.', 401);
        return result;
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 401 &&
          generation === authGeneration.current
        ) {
          void signOut().catch(() => undefined);
        }
        throw error;
      }
    },
    [signOut],
  );

  const accountId = account?.id;
  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    setOverviewLoading(true);
    setOverviewError(null);
    void loadOverview(request, controller.signal)
      .then(
        (data) => {
          if (!controller.signal.aborted) setOverview(data);
        },
        (error: Error) => {
          if (!controller.signal.aborted) setOverviewError(error.message);
        },
      )
      .finally(() => {
        if (!controller.signal.aborted) setOverviewLoading(false);
      });
    return () => controller.abort();
  }, [accountId, refreshVersion, request]);

  return (
    <Context.Provider
      value={{
        account,
        sessionError,
        verifySession,
        signIn,
        signOut,
        request,
        overview,
        overviewError,
        overviewLoading,
        refreshVersion,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('SessionProvider is required');
  return value;
}
