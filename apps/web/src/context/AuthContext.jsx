'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { checkAuthStatus, logout } from '@/services/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    checkAuthStatus().then((account) => {
      // A profile response or Google sign-in can finish before this request.
      if (active) setUser((current) => current ?? account);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    try {
      await logout();
      // Discard the previous account's client-side route cache with the session.
      window.location.replace(pathname.startsWith('/admin/') ? '/admin/login' : '/');
    } catch {
      setError('Unable to sign out. Please try again.');
    }
  }

  function updateUserData(data) {
    setUser((current) => ({ ...current, ...data }));
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, setUser, updateUserData, handleLogout }}>
      {error && (
        <div className="fixed top-4 inset-x-4 z-50 mx-auto max-w-md rounded-lg bg-red-50 p-3 text-center text-red-700" role="alert">
          {error}
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
