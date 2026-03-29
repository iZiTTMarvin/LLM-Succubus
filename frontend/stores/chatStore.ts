"use client";

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';
import { parseThinkingFromText } from '@/lib/parseThinking';

interface User {
  id: string;
  username: string;
  role: 'user' | 'admin';
}

interface Model {
  id: string;
  name: string;
  provider: string;
  api_url: string;
  model_id: string;
  supports_vision?: boolean | null;
  enabled: boolean;
}

interface Attachment {
  type: 'image' | 'file';
  name: string;
  data_b64: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinkingContent?: string;
  isThinking?: boolean;
  thinkingStartTime?: number;
  thinkingElapsed?: number | null;
  attachments?: Attachment[];
  created_at?: string;
}

interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model_id: string;
  created_at: string;
  updated_at: string;
}

interface ChatStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  models: Model[];
  selectedModelId: string | null;
  selectedModel: Model | null;
  fetchModels: () => Promise<void>;
  setSelectedModel: (modelId: string) => void;
  conversations: Conversation[];
  currentConversationId: string | null;
  fetchConversations: () => Promise<void>;
  createConversation: (modelId?: string) => Promise<string>;
  deleteConversation: (id: string) => Promise<void>;
  setCurrentConversation: (id: string | null) => void;
  messages: Message[];
  isStreaming: boolean;
  fetchMessages: (conversationId: string) => Promise<void>;
  addMessage: (message: Message) => void;
  clearMessages: () => void;
  setIsStreaming: (isStreaming: boolean) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const errorData = await response.json();
    if (typeof errorData?.detail === 'string' && errorData.detail.trim()) {
      return errorData.detail;
    }
  } catch {
    // ignore parse error and fallback to default message
  }

  return fallback;
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      
      login: async (username: string, password: string) => {
        try {
          const res = await fetch(`${API_BASE}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
          });
          if (!res.ok) return false;
          const data = await res.json();
          set({ 
            user: data.user, 
            token: data.access_token, 
            isAuthenticated: true 
          });
          return true;
        } catch {
          return false;
        }
      },
      
      register: async (username: string, password: string) => {
        try {
          const res = await fetch(`${API_BASE}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
          });
          if (!res.ok) return false;
          const data = await res.json();
          set({ 
            user: data.user, 
            token: data.access_token, 
            isAuthenticated: true 
          });
          return true;
        } catch {
          return false;
        }
      },
      
      logout: () => {
        set({ 
          user: null, 
          token: null, 
          isAuthenticated: false,
          conversations: [],
          currentConversationId: null,
          messages: [],
        });
      },
      
      checkAuth: async () => {
        const token = get().token;
        if (!token) {
          set({ isAuthenticated: false, user: null });
          return;
        }
        try {
          const res = await fetch(`${API_BASE}/api/auth/me`, {
            headers: { 'Authorization': `Bearer ${token}` },
          });
          if (res.ok) {
            const user = await res.json();
            set({ user, isAuthenticated: true });
          } else {
            set({ user: null, token: null, isAuthenticated: false });
          }
        } catch {
          set({ user: null, token: null, isAuthenticated: false });
        }
      },
      
      models: [],
      selectedModelId: null,
      selectedModel: null,
      
      fetchModels: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const res = await fetch(`${API_BASE}/api/models`, {
            headers: { 'Authorization': `Bearer ${token}` },
          });
          if (res.ok) {
            const models = await res.json();
            set({ models });
            if (models.length > 0 && !get().selectedModelId) {
              set({ selectedModelId: models[0].id, selectedModel: models[0] });
            }
          }
        } catch {
          toast.error('获取模型列表失败');
        }
      },
      
      setSelectedModel: (modelId: string) => {
        const model = get().models.find(m => m.id === modelId) || null;
        set({ selectedModelId: modelId, selectedModel: model });
      },
      
      conversations: [],
      currentConversationId: null,
      
      fetchConversations: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const res = await fetch(`${API_BASE}/api/conversations`, {
            headers: { 'Authorization': `Bearer ${token}` },
          });
          if (res.ok) {
            const conversations = await res.json();
            set({ conversations });
          }
        } catch {
          toast.error('获取对话列表失败');
        }
      },
      
      createConversation: async (modelId?: string) => {
        const token = get().token;
        if (!token) return '';
        try {
          const res = await fetch(`${API_BASE}/api/conversations`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify({ model_id: modelId || get().selectedModelId }),
          });
          if (res.ok) {
            const conv = await res.json();
            set(state => ({
              conversations: [conv, ...state.conversations],
              currentConversationId: conv.id,
              messages: [],
            }));
            return conv.id;
          }
        } catch {
          toast.error('创建对话失败');
        }
        return '';
      },
      
      deleteConversation: async (id: string) => {
        const token = get().token;
        if (!token) {
          throw new Error('未登录');
        }

        const res = await fetch(`${API_BASE}/api/conversations/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        });

        if (res.status === 401) {
          get().logout();
          throw new Error('登录已过期，请重新登录');
        }

        if (!res.ok) {
          throw new Error(await extractErrorMessage(res, '删除对话失败'));
        }

        set(state => ({
          conversations: state.conversations.filter(c => c.id !== id),
          currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
        }));
      },
      
      setCurrentConversation: (id: string | null) => {
        const currentConversationId = get().currentConversationId;
        if (currentConversationId === id) {
          return;
        }

        set({
          currentConversationId: id,
          messages: [],
        });
      },
      
      messages: [],
      isStreaming: false,
      
      fetchMessages: async (conversationId: string) => {
        const token = get().token;
        if (!token) return;
        try {
          const res = await fetch(`${API_BASE}/api/conversations/${conversationId}/messages`, {
            headers: { 'Authorization': `Bearer ${token}` },
          });
          if (res.ok) {
            const rawMessages = await res.json();
            if (get().currentConversationId !== conversationId) {
              return;
            }
            const messages = rawMessages.map((msg: Message) => {
              if (msg.role === 'assistant' && /<think>/i.test(msg.content)) {
                const parsed = parseThinkingFromText(msg.content);
                return {
                  ...msg,
                  content: parsed.visibleContent,
                  thinkingContent: parsed.thinkingContent || undefined,
                };
              }
              return msg;
            });
            set({ messages });
          }
        } catch {
          toast.error('获取消息记录失败');
        }
      },
      
      addMessage: (message: Message) => {
        set(state => ({ messages: [...state.messages, message] }));
      },
      
      clearMessages: () => set({ messages: [] }),
      
      setIsStreaming: (isStreaming: boolean) => set({ isStreaming }),
      
      theme: 'dark',
      
      toggleTheme: () => {
        const newTheme = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: newTheme });
        document.documentElement.classList.toggle('dark', newTheme === 'dark');
      },
    }),
    {
      name: 'chat-marvin-storage',
      partialize: (state) => ({
        token: state.token,
        currentConversationId: state.currentConversationId,
        selectedModelId: state.selectedModelId,
        theme: state.theme,
      }),
    }
  )
);

if (typeof window !== 'undefined') {
  useChatStore.persist.onFinishHydration((state) => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  });
  const currentTheme = useChatStore.getState().theme;
  document.documentElement.classList.toggle('dark', currentTheme === 'dark');
}
