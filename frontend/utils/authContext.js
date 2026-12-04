import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';
import { disconnectSocket } from './socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('chatbot_token');
    if (!savedToken) {
      setLoading(false);
      return;
    }

    authApi
      .me(savedToken)
      .then((res) => {
        setToken(savedToken);
        setUser(res.user);
      })
      .catch(() => {
        localStorage.removeItem('chatbot_token');
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const theme = user?.preferences?.theme || 'dark';
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [user?.preferences?.theme]);

  const loginSuccess = (newToken, newUser) => {
    localStorage.setItem('chatbot_token', newToken);
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('chatbot_token');
    disconnectSocket();
    setToken(null);
    setUser(null);
  };

  const updatePreferences = async (updates) => {
    const res = await authApi.updatePreferences(updates);
    setUser(res.user);
    return res.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        loginSuccess,
        logout,
        updatePreferences,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
