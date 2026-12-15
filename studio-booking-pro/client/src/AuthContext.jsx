import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setToken, refreshSession } from './api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On page load, try to restore the session from the refresh cookie
  useEffect(() => { refreshSession().then(d => { if (d) setUser(d.user); setLoading(false); }); }, []);

  const start = d => { setToken(d.accessToken); setUser(d.user); return d.user; };
  const login = useCallback(async (email, password) => start(await api('/auth/login', { method: 'POST', body: { email, password } })), []);
  const register = useCallback(async (name, email, password) => start(await api('/auth/register', { method: 'POST', body: { name, email, password } })), []);
  const logout = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } catch {} setToken(null); setUser(null); }, []);

  return <AuthCtx.Provider value={{ user, loading, login, register, logout }}>{children}</AuthCtx.Provider>;
}
