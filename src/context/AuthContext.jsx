import { createContext, useContext, useState, useEffect } from 'react';
import { getUserIdFromToken } from '../utils/jwt';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const storedToken = localStorage.getItem('token');
      const storedUser = JSON.parse(localStorage.getItem('user'));
      if (storedToken) {
        setToken(storedToken);
        // Re-derive userId from token to fix any stale data
        const freshId = getUserIdFromToken(storedToken);
        if (storedUser) {
          setUser({ ...storedUser, id: freshId });
        }
      } else if (storedUser) {
        setUser(storedUser);
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  const loginUser = (userData, tokenStr) => {
    const userId = getUserIdFromToken(tokenStr);
    const enriched = { ...userData, id: userId };
    localStorage.setItem('token', tokenStr);
    localStorage.setItem('user', JSON.stringify(enriched));
    setToken(tokenStr);
    setUser(enriched);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loginUser, logout, isAuthenticated: !!token, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
