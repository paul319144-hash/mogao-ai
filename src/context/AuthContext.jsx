import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [quota, setQuota] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api('/api/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setQuota(null);
      return () => { active = false; };
    }
    api('/api/quota').then((data) => { if (active) setQuota(data.quota); }).catch(() => { if (active) setQuota(null); });
    return () => { active = false; };
  }, [user]);

  const refreshQuota = useCallback(async () => {
    if (!user) return null;
    const data = await api('/api/quota');
    setQuota(data.quota);
    return data.quota;
  }, [user]);

  const updateQuota = useCallback((value) => setQuota(value), []);

  const login = useCallback(async (credentials) => {
    const data = await api('/api/auth/login', { method: 'POST', body: credentials });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (credentials) => {
    const data = await api('/api/auth/register', { method: 'POST', body: credentials });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setQuota(null);
  }, []);

  const value = useMemo(() => ({ user, quota, loading, login, register, logout, refresh, refreshQuota, updateQuota }), [user, quota, loading, login, register, logout, refresh, refreshQuota, updateQuota]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
