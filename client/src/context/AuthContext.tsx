import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api, { TOKEN_KEY } from '../lib/api';
import { Seller } from '../types';

interface AuthContextValue {
  seller: Seller | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginWithToken: (token: string, sellerData: Seller) => void;
  refreshSeller: () => Promise<void>;
  updateSellerLocal: (sellerData: Seller) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [seller, setSeller] = useState<Seller | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshSeller = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setSeller(null);
      setIsLoading(false);
      return;
    }

    try {
      const res = await api.get<{ success: boolean; data: { seller: Seller } }>('/auth/me');
      setSeller(res.data.data.seller);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setSeller(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSeller();
  }, [refreshSeller]);

  const loginWithToken = useCallback((token: string, sellerData: Seller) => {
    localStorage.setItem(TOKEN_KEY, token);
    setSeller(sellerData);
  }, []);

  const updateSellerLocal = useCallback((sellerData: Seller) => {
    setSeller(sellerData);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless of server response
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      setSeller(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        seller,
        isLoading,
        isAuthenticated: Boolean(seller),
        loginWithToken,
        refreshSeller,
        updateSellerLocal,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
