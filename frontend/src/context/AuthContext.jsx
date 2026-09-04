/**
 * Authentication Context
 * 
 * Manages user authentication state and session persistence using Local Storage
 */

import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext(null);

const normalizeUser = (userData) => {
  if (!userData) return null;

  return {
    ...userData,
    name: userData.name || userData.fullName || 'User'
  };
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const logoutTimer = useRef(null);

  useEffect(() => {
    restoreSession();
    return () => {
      if (logoutTimer.current) clearTimeout(logoutTimer.current);
    };
  }, []);

  const restoreSession = () => {
    try {
      const storedToken = localStorage.getItem('tubwire_token');
      
      if (storedToken) {
        const decoded = jwtDecode(storedToken);
        const timeUntilExpiry = decoded.exp * 1000 - Date.now();
        
        if (timeUntilExpiry <= 0) {
          logout();
        } else {
          setToken(storedToken);
          
          const storedUser = localStorage.getItem('tubwire_user');
          if (storedUser) {
            const parsedUser = normalizeUser(JSON.parse(storedUser));
            setUser(parsedUser);
            setIsAuthenticated(true);
            
            // Set auto-logout timer
            logoutTimer.current = setTimeout(() => {
              logout();
            }, timeUntilExpiry);
          }
        }
      }
    } catch (error) {
      console.error('Session restoration error:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  const login = (userData, authToken) => {
    try {
      const normalizedUser = normalizeUser(userData);
      localStorage.setItem('tubwire_token', authToken);
      localStorage.setItem('tubwire_user', JSON.stringify(normalizedUser));
      
      setToken(authToken);
      setUser(normalizedUser);
      setIsAuthenticated(true);

      const decoded = jwtDecode(authToken);
      const timeUntilExpiry = decoded.exp * 1000 - Date.now();
      if (logoutTimer.current) clearTimeout(logoutTimer.current);
      if (timeUntilExpiry > 0) {
        logoutTimer.current = setTimeout(() => {
          logout();
        }, timeUntilExpiry);
      }
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem('tubwire_token');
    localStorage.removeItem('tubwire_user');
    
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
    if (logoutTimer.current) clearTimeout(logoutTimer.current);
  };

  const updateUser = (updatedUserData) => {
    const normalizedUser = normalizeUser(updatedUserData);
    localStorage.setItem('tubwire_user', JSON.stringify(normalizedUser));
    setUser(normalizedUser);
  };

  const value = {
    user,
    token,
    isAuthenticated,
    loading,
    login,
    logout,
    updateUser
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
