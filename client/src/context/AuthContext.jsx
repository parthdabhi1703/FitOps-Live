import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken, trySilentRefresh } from '../api/client';
import i18n, { LANG_STORAGE_KEY } from '../i18n';

const AuthContext = createContext(null);

function applyUserLanguage(user) {
  const pref = user?.preferredLanguage;
  if (pref && (pref === 'en' || pref === 'hi' || pref === 'gu')) {
    i18n.changeLanguage(pref);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, pref);
    } catch {
      // Ignore storage failures
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    trySilentRefresh()
      .then((data) => {
        if (!active) return;
        if (data?.user && data?.accessToken) {
          setAccessToken(data.accessToken);
          setUser(data.user);
          applyUserLanguage(data.user);
        } else {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest('/auth/me');
      setUser(res.data.user);
      return res.data.user;
    } catch {
      return null;
    }
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: credentials,
      auth: false,
    });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    applyUserLanguage(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', auth: false });
    } catch {
      // Clear local session regardless of server response
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = {
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
