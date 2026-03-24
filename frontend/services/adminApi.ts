/**
 * 管理后台 API 调用层
 * 
 * 提供管理员专用的 API 函数，用于模型 CRUD、提示词 CRUD、用户列表查询。
 * 所有请求需要 admin 角色的 JWT token。
 */

import { useChatStore } from '@/stores/chatStore';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

/**
 * 获取带认证头的请求配置
 * @returns 包含 Authorization 和 Content-Type 的 headers
 */
function getAuthHeaders(): HeadersInit {
  const token = useChatStore.getState().token;
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// ============ 模型管理 ============

/** 模型创建请求参数 */
export interface ModelCreateParams {
  name: string;
  provider: string;
  api_url: string;
  api_key: string;
  model_id: string;
  supports_vision?: boolean | null;
  enabled?: boolean;
  sort_order?: number;
}

/** 模型更新请求参数 */
export interface ModelUpdateParams {
  name?: string;
  provider?: string;
  api_url?: string;
  api_key?: string;
  model_id?: string;
  supports_vision?: boolean | null;
  enabled?: boolean;
  sort_order?: number;
}

/** 管理员模型响应（包含 api_key） */
export interface AdminModel {
  id: string;
  name: string;
  provider: string;
  api_url: string;
  api_key: string;
  model_id: string;
  supports_vision: boolean | null;
  enabled: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/**
 * 获取所有模型列表（管理员视图，包含 api_key）
 * @returns 模型数组
 */
export async function fetchAdminModels(): Promise<AdminModel[]> {
  const res = await fetch(`${API_BASE}/api/admin/models`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('获取模型列表失败');
  return res.json();
}

/**
 * 创建新模型
 * @param params 模型配置参数
 * @returns 创建的模型对象
 */
export async function createModel(params: ModelCreateParams): Promise<AdminModel> {
  const res = await fetch(`${API_BASE}/api/admin/models`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('创建模型失败');
  return res.json();
}

/**
 * 更新模型配置
 * @param modelId 模型 ID
 * @param params 要更新的字段
 */
export async function updateModel(modelId: string, params: ModelUpdateParams): Promise<void> {
  const res = await fetch(`${API_BASE}/api/admin/models/${modelId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('更新模型失败');
}

/**
 * 删除（禁用）模型
 * @param modelId 模型 ID
 */
export async function deleteModel(modelId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/admin/models/${modelId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('删除模型失败');
}

// ============ 提示词管理 ============

/** 提示词创建请求参数 */
export interface PromptCreateParams {
  model_id: string;
  name: string;
  system_prompt: string;
  enabled?: boolean;
}

/** 提示词更新请求参数 */
export interface PromptUpdateParams {
  name?: string;
  system_prompt?: string;
  enabled?: boolean;
}

/** 提示词响应 */
export interface AdminPrompt {
  id: string;
  model_id: string;
  name: string;
  system_prompt: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * 获取所有提示词列表
 * @returns 提示词数组
 */
export async function fetchAdminPrompts(): Promise<AdminPrompt[]> {
  const res = await fetch(`${API_BASE}/api/admin/prompts`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('获取提示词列表失败');
  return res.json();
}

/**
 * 创建新提示词
 * @param params 提示词参数
 * @returns 创建的提示词对象
 */
export async function createPrompt(params: PromptCreateParams): Promise<AdminPrompt> {
  const res = await fetch(`${API_BASE}/api/admin/prompts`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('创建提示词失败');
  return res.json();
}

/**
 * 更新提示词
 * @param promptId 提示词 ID
 * @param params 要更新的字段
 */
export async function updatePrompt(promptId: string, params: PromptUpdateParams): Promise<void> {
  const res = await fetch(`${API_BASE}/api/admin/prompts/${promptId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('更新提示词失败');
}

/**
 * 删除（禁用）提示词
 * @param promptId 提示词 ID
 */
export async function deletePrompt(promptId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/admin/prompts/${promptId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('删除提示词失败');
}

// ============ 用户管理 ============

/** 用户响应 */
export interface AdminUser {
  id: string;
  username: string;
  role: string;
  created_at: string;
  deleted_at: string | null;
}

/**
 * 获取所有用户列表
 * @returns 用户数组
 */
export async function fetchUsers(): Promise<AdminUser[]> {
  const res = await fetch(`${API_BASE}/api/admin/users`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('获取用户列表失败');
  return res.json();
}
