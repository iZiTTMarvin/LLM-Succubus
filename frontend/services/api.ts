import { useChatStore } from '@/stores/chatStore';

export interface ApiConversation {
  id: string;
  [key: string]: unknown;
}

export interface ApiModel {
  [key: string]: unknown;
}

export interface ApiMessage {
  [key: string]: unknown;
}

// API基础URL
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

/**
 * 流式聊天回调选项
 */
export interface StreamChatCallbacks {
  /** 接收正式回答数据块的回调 */
  onChunk: (content: string) => void;
  /** 接收思考内容数据块的回调（reasoning_content 字段级分离） */
  onThinkingChunk?: (content: string) => void;
}

/**
 * 发送流式聊天消息
 * @param message 用户消息
 * @param modelId 模型ID
 * @param conversationId 对话ID（可选）
 * @param attachments 附件（可选）
 * @param callbacks 回调函数集合（onChunk, onThinkingStart, onThinkingEnd）
 * @param signal AbortController signal
 */
export async function streamChat(
  message: string,
  modelId: string,
  conversationId: string | null,
  attachments: Array<{ type: string; name: string; data_b64: string }> | undefined,
  callbacks: StreamChatCallbacks | ((content: string) => void),
  signal: AbortSignal
): Promise<string | null> {
  // 兼容旧的单回调形式
  const cb: StreamChatCallbacks = typeof callbacks === 'function'
    ? { onChunk: callbacks }
    : callbacks;

  const store = useChatStore.getState();
  const token = store.token;
  
  if (!token) {
    throw new Error('未登录');
  }

  const response = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message,
      model_id: modelId,
      conversation_id: conversationId,
      attachments: attachments || [],
    }),
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) {
      store.logout();
      throw new Error('登录已过期，请重新登录');
    }

    let errorDetail = '';
    try {
      const errorData = await response.json();
      if (typeof errorData?.detail === 'string') {
        errorDetail = errorData.detail;
      }
    } catch {
      // ignore parse error and fallback to status text
    }

    throw new Error(errorDetail || `请求失败: ${response.status}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let result = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n');

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;

      const data = line.slice(6);
      if (data === '[DONE]') {
        return result;
      }
      if (data.startsWith('[ERROR]')) {
        throw new Error(data.slice(7).trim());
      }

      // 尝试 JSON 解析（新格式：{type, text}）
      try {
        const event = JSON.parse(data) as { type: string; text: string };
        if (event.type === 'thinking') {
          cb.onThinkingChunk?.(event.text);
        } else {
          cb.onChunk(event.text);
          result += event.text;
        }
      } catch {
        // fallback：纯文本（旧格式兼容）
        cb.onChunk(data);
        result += data;
      }
    }
  }

  return result;
}

/**
 * 获取模型列表
 */
export async function fetchModels(): Promise<ApiModel[]> {
  const store = useChatStore.getState();
  if (!store.token) return [];
  
  const res = await fetch(`${API_BASE}/api/models`, {
    headers: { 'Authorization': `Bearer ${store.token}` },
  });
  
  if (!res.ok) throw new Error('获取模型列表失败');
  return res.json();
}

/**
 * 获取对话列表
 */
export async function fetchConversations(): Promise<ApiConversation[]> {
  const store = useChatStore.getState();
  if (!store.token) return [];
  
  const res = await fetch(`${API_BASE}/api/conversations`, {
    headers: { 'Authorization': `Bearer ${store.token}` },
  });
  
  if (!res.ok) throw new Error('获取对话列表失败');
  return res.json();
}

/**
 * 获取对话消息
 */
export async function fetchMessages(conversationId: string): Promise<ApiMessage[]> {
  const store = useChatStore.getState();
  if (!store.token) return [];
  
  const res = await fetch(`${API_BASE}/api/conversations/${conversationId}/messages`, {
    headers: { 'Authorization': `Bearer ${store.token}` },
  });
  
  if (!res.ok) throw new Error('获取消息失败');
  return res.json();
}

/**
 * 创建新对话
 */
export async function createConversation(modelId?: string): Promise<ApiConversation> {
  const store = useChatStore.getState();
  if (!store.token) throw new Error('未登录');
  
  const res = await fetch(`${API_BASE}/api/conversations`, {
    method: 'POST',
    headers: { 
      'Authorization': `Bearer ${store.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model_id: modelId || store.selectedModelId }),
  });
  
  if (!res.ok) throw new Error('创建对话失败');
  return res.json();
}

/**
 * 删除对话
 */
export async function deleteConversation(conversationId: string): Promise<void> {
  const store = useChatStore.getState();
  if (!store.token) throw new Error('未登录');
  
  const res = await fetch(`${API_BASE}/api/conversations/${conversationId}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${store.token}` },
  });
  
  if (!res.ok) throw new Error('删除对话失败');
}

export { API_BASE };
