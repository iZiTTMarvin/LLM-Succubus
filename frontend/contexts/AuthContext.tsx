"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useChatStore } from '@/stores/chatStore';

interface AuthContextType {
  isAuthenticated: boolean;
  user: { id: string; username: string; role: 'user' | 'admin' } | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { 
    isAuthenticated, 
    user, 
    token, 
    login, 
    register, 
    logout, 
    checkAuth,
    fetchModels,
    fetchConversations 
  } = useChatStore();
  
  const [isLoading, setIsLoading] = useState(true);

  // 初始化检查认证状态
  useEffect(() => {
    const init = async () => {
      await checkAuth();
      setIsLoading(false);
    };
    init();
  }, []);

  // 登录成功后加载数据
  useEffect(() => {
    if (isAuthenticated && token) {
      fetchModels();
      fetchConversations();
    }
  }, [isAuthenticated, token]);

  return (
    <AuthContext.Provider value={{ 
      isAuthenticated, 
      user, 
      isLoading,
      login, 
      register, 
      logout 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
