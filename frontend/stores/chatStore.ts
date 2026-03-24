"use client";

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';
import { parseThinkingFromText } from '@/lib/parseThinking';

// 用户类型
interface User {
  id: string;
  username: string;
  role: 'user' | 'admin';
}

// 模型类型
interface Model {
  id: string;
  name: string;
  provider: string;
  api_url: string;
  model_id: string;
  enabled: boolean;
}

// 附件类型
interface Attachment {
  type: 'image' | 'file';
  name: string;
  data_b64: string;
}

// 消息类型
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** 思考块内容（从 <think> 标签中提取） */
  thinkingContent?: string;
  /** 当前消息是否处于思考阶段（消息级，非线程级） */
  isThinking?: boolean;
  /** 思考开始时间戳 (ms) */
  thinkingStartTime?: number;
  /** 思考耗时 (ms)，思考结束后冻结 */
  thinkingElapsed?: number | null;
  attachments?: Attachment[];
  created_at?: string;
}

// 对话类型
interface Conversation {
  id: string;
  user_id: string;
  title: string;
  model_id: string;
  created_at: string;
  updated_at: string;
}

// Store接口
interface ChatStore {
  // 认证状态
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  
  // 登录
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  
  // 模型
  models: Model[];
  selectedModelId: string | null;
  selectedModel: Model | null;
  fetchModels: () => Promise<void>;
  setSelectedModel: (modelId: string) => void;
  
  // 对话
  conversations: Conversation[];
  currentConversationId: string | null;
  fetchConversations: () => Promise<void>;
  createConversation: (modelId?: string) => Promise<string>;
  deleteConversation: (id: string) => Promise<void>;
  setCurrentConversation: (id: string | null) => void;
  
  // 消息
  messages: Message[];
  isStreaming: boolean;
  fetchMessages: (conversationId: string) => Promise<void>;
  addMessage: (message: Message) => void;
  clearMessages: () => void;
  setIsStreaming: (isStreaming: boolean) => void;
  
  // 主题
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      // 认证状态
      user: null,
      token: null,
      isAuthenticated: false,
      
      // 登录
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
      
      // 注册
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
      
      // 登出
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
      
      // 检查认证状态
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
      
      // 模型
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
            // 默认选择第一个模型
            if (models.length > 0 && !get().selectedModelId) {
              set({ selectedModelId: models[0].id, selectedModel: models[0] });
            }
          }
        } catch (e) {
          toast.error('获取模型列表失败');
        }
      },
      
      setSelectedModel: (modelId: string) => {
        const model = get().models.find(m => m.id === modelId) || null;
        set({ selectedModelId: modelId, selectedModel: model });
      },
      
      // 对话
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
        } catch (e) {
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
        } catch (e) {
          toast.error('创建对话失败');
        }
        return '';
      },
      
      deleteConversation: async (id: string) => {
        const token = get().token;
        if (!token) return;
        try {
          const res = await fetch(`${API_BASE}/api/conversations/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
          });
          if (res.ok) {
            set(state => ({
              conversations: state.conversations.filter(c => c.id !== id),
              currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
            }));
          }
        } catch (e) {
          toast.error('删除对话失败');
        }
      },
      
      setCurrentConversation: (id: string | null) => {
        set({ currentConversationId: id });
        if (id === null) {
          set({ messages: [] });
        }
      },
      
      // 消息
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
            // 解析 assistant 消息中的 <think> 标签，填充 thinkingContent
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
        } catch (e) {
          toast.error('获取消息记录失败');
        }
      },
      
      addMessage: (message: Message) => {
        set(state => ({ messages: [...state.messages, message] }));
      },
      
      clearMessages: () => set({ messages: [] }),
      
      setIsStreaming: (isStreaming: boolean) => set({ isStreaming }),
      
      // 主题
      theme: 'dark',
      
      toggleTheme: () => {
        // 先计算新主题值，再 set，避免 set 后 get 取到旧值的问题
        const newTheme = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: newTheme });
        // 同步 html 元素的 dark class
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

// 页面加载时从 persist 恢复主题：监听 store rehydrate，同步 html 的 dark class
if (typeof window !== 'undefined') {
  // 延迟执行，等待 zustand persist rehydrate 完成
  const unsubFinishHydration = useChatStore.persist.onFinishHydration((state) => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  });
  // 立即检查当前状态（防止 onFinishHydration 已经触发过）
  const currentTheme = useChatStore.getState().theme;
  document.documentElement.classList.toggle('dark', currentTheme === 'dark');
}
