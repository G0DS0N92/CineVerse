import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('cineverse_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('cineverse_token') || null);
  const [loading, setLoading] = useState(true);

  // Check token validity on app launch & listen for unauthorized events
  useEffect(() => {
    const verifyUser = async () => {
      const storedToken = localStorage.getItem('cineverse_token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const { data } = await API.get('/auth/me');
        if (data.success && data.user) {
          setUser(data.user);
          localStorage.setItem('cineverse_user', JSON.stringify(data.user));
        }
      } catch (err) {
        console.warn('Session expired or invalid, logging out.');
        logout();
      } finally {
        setLoading(false);
      }
    };

    verifyUser();

    // Synchronize React state whenever any API call returns 401 Unauthorized
    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('cineverse:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('cineverse:unauthorized', handleUnauthorized);
    };
  }, []);

  // Register user
  const register = async (name, email, password, age) => {
    const { data } = await API.post('/auth/register', {
      name,
      email,
      password,
      age: age ? Number(age) : null,
    });
    if (data.success) {
      API.invalidateCache('/watchlist');
      API.invalidateCache('/cinepath');
      setToken(data.token);
      setUser(data.user);
      sessionStorage.setItem('cineverse_is_new_user', 'true');
      localStorage.setItem('cineverse_token', data.token);
      localStorage.setItem('cineverse_user', JSON.stringify(data.user));
    }
    return data;
  };

  // Login user
  const login = async (email, password) => {
    const { data } = await API.post('/auth/login', { email, password });
    if (data.success) {
      API.invalidateCache('/watchlist');
      API.invalidateCache('/cinepath');
      setToken(data.token);
      setUser(data.user);
      sessionStorage.removeItem('cineverse_is_new_user');
      localStorage.setItem('cineverse_token', data.token);
      localStorage.setItem('cineverse_user', JSON.stringify(data.user));
    }
    return data;
  };

  // Logout user
  const logout = () => {
    API.invalidateCache('/watchlist');
    API.invalidateCache('/cinepath');
    setUser(null);
    setToken(null);
    sessionStorage.removeItem('cineverse_is_new_user');
    localStorage.removeItem('cineverse_token');
    localStorage.removeItem('cineverse_user');
  };

  // Update profile name and avatar
  const updateProfile = async (profileData) => {
    const payload = typeof profileData === 'string' ? { name: profileData } : profileData;
    const { data } = await API.patch('/auth/profile', payload);
    if (data.success) {
      setUser(data.user);
      localStorage.setItem('cineverse_user', JSON.stringify(data.user));
    }
    return data;
  };

  // Permanently delete user account with server-verified OTP
  const deleteAccount = async (otpCode) => {
    const { data } = await API.delete('/auth/profile', {
      data: { otpCode },
    });
    if (data.success) {
      logout();
    }
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        updateProfile,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
