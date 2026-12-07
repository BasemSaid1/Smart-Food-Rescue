import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SESSION_EXPIRED_EVENT, api } from "./api";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  loading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const refreshProfile = useCallback(async () => {
    // مفيش توكن في المتصفح بعد كده: الجلسة كلها في كوكيز HttpOnly
    try {
      const response = await api<{ user: User }>("/users/profile");
      setUser(response.data.user);
      setSessionExpired(false);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refreshProfile().finally(() => setLoading(false));
  }, [refreshProfile]);

  // أي طلب بيفشل بعد فشل التجديد بيوصل هنا مرة واحدة
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api<{
      credentials: { accessToken: string; refreshToken: string };
      user: User;
    }>("/auth/login", { method: "POST", body: { email, password } });

    setUser(response.data.user);
    setSessionExpired(false);
    return response.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST", body: {} });
    } catch {
      // الجلسة ممكن تكون منتهية أصلًا
    }
    setUser(null);
    setSessionExpired(false);
  }, []);

  const value = useMemo(
    () => ({ user, loading, sessionExpired, login, logout, refreshProfile }),
    [user, loading, sessionExpired, login, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthState => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
};
