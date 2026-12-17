import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { User } from './types';
import { queueBackup } from './backup';

const USERS_KEY = 'footprint.users.v1';
const SESSION_KEY = 'footprint.session.v1';

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

type Session =
  | { type: 'user'; userId: string }
  | { type: 'guest' }
  | null;

type AuthContextValue = {
  user: User | null;
  isGuest: boolean;
  loading: boolean;
  /** 已登录或游客模式 */
  isAuthenticated: boolean;
  register: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  /** 修改当前账号密码 */
  changePassword: (oldPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  loginAsGuest: () => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [session, setSession] = useState<Session>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [rawUsers, rawSession] = await Promise.all([
          AsyncStorage.getItem(USERS_KEY),
          AsyncStorage.getItem(SESSION_KEY),
        ]);
        if (rawUsers) setUsers(JSON.parse(rawUsers));
        if (rawSession) setSession(JSON.parse(rawSession));
      } catch {
        // 忽略
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persistUsers = (next: User[]) => {
    setUsers(next);
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(next)).catch(() => {});
    queueBackup();
  };

  const persistSession = (next: Session) => {
    setSession(next);
    AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next)).catch(() => {});
    queueBackup();
  };

  const user = useMemo(() => {
    if (session?.type === 'user') return users.find((u) => u.id === session.userId) ?? null;
    return null;
  }, [session, users]);

  const value = useMemo<AuthContextValue>(() => {
    const register = async (username: string, password: string) => {
      const name = username.trim();
      if (name.length < 2) return { ok: false, error: '用户名至少 2 个字符' };
      if (password.length < 4) return { ok: false, error: '密码至少 4 位' };
      if (users.some((u) => u.username === name)) return { ok: false, error: '用户名已存在' };
      const newUser: User = {
        id: uid('user'),
        username: name,
        password,
        createdAt: Date.now(),
      };
      const next = [...users, newUser];
      persistUsers(next);
      persistSession({ type: 'user', userId: newUser.id });
      return { ok: true };
    };

    const login = async (username: string, password: string) => {
      const name = username.trim();
      const found = users.find((u) => u.username === name);
      if (!found) return { ok: false, error: '用户不存在' };
      if (found.password !== password) return { ok: false, error: '密码错误' };
      persistSession({ type: 'user', userId: found.id });
      return { ok: true };
    };

    const loginAsGuest = () => persistSession({ type: 'guest' });

    const changePassword = async (oldPassword: string, newPassword: string) => {
      if (!user) return { ok: false, error: '请先登录' };
      if (oldPassword !== user.password) return { ok: false, error: '当前密码不正确' };
      if (newPassword.length < 4) return { ok: false, error: '新密码至少 4 位' };
      if (newPassword === oldPassword) return { ok: false, error: '新密码不能与当前密码相同' };
      persistUsers(users.map((u) => (u.id === user.id ? { ...u, password: newPassword } : u)));
      return { ok: true };
    };

    const logout = () => persistSession(null);

    return {
      user,
      isGuest: session?.type === 'guest',
      loading,
      isAuthenticated: session !== null,
      register,
      login,
      changePassword,
      loginAsGuest,
      logout,
    };
  }, [users, session, user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
