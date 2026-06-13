import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserSession } from '../types';
import { LMSService } from '../services/lmsService';
import { isFirebaseEnabled } from '../services/firebase';

interface AuthContextType {
  user: UserSession | null;
  loading: boolean;
  error: string | null;
  login: (email: string) => Promise<UserSession>;
  logout: () => void;
  isOfflineMode: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check local storage persistent sessions on mount
    const stored = localStorage.getItem("applied_ai_auth_user");
    if (stored) {
      try {
        setUser(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse persistent auth user:", e);
        localStorage.removeItem("applied_ai_auth_user");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      const session = await LMSService.login(email);
      setUser(session);
      localStorage.setItem("applied_ai_auth_user", JSON.stringify(session));
      setLoading(false);
      return session;
    } catch (err: any) {
      const msg = err.message || "An authentication error occurred.";
      setError(msg);
      setLoading(false);
      throw new Error(msg);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("applied_ai_auth_user");
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      error,
      login,
      logout,
      isOfflineMode: !isFirebaseEnabled
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
};
