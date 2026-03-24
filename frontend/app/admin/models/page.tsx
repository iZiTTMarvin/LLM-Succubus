"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { PlusIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import {
  fetchAdminModels,
  createModel,
  updateModel,
  deleteModel,
  type AdminModel,
  type ModelCreateParams,
  type ModelUpdateParams,
} from '@/services/adminApi';
import { cn } from '@/lib/utils';

/**
 * 模型管理页面 — 列表 + 新增/编辑 Dialog + 删除确认
 *
 * 调用后端 /api/admin/models CRUD 接口
 */
export default function ModelsPage() {
  const [models, setModels] = useState<AdminModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingModel, setEditingModel] = useState<AdminModel | null>(null);

  // 表单状态
  const [formData, setFormData] = useState<ModelCreateParams>({
    name: '',
    provider: 'openai',
    api_url: '',
    api_key: '',
    model_id: '',
    supports_vision: null,
  });

  /** 加载模型列表 */
  const loadModels = async () => {
    try {
      setLoading(true);
      const data = await fetchAdminModels();
      setModels(data);
    } catch (e: any) {
      toast.error(e.message || '获取模型列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModels();
  }, []);

  /** 打开新增表单 */
  const handleAdd = () => {
    setEditingModel(null);
    setFormData({ name: '', provider: 'openai', api_url: '', api_key: '', model_id: '', supports_vision: null });
    setShowForm(true);
  };

  /** 打开编辑表单 */
  const handleEdit = (model: AdminModel) => {
    setEditingModel(model);
    setFormData({
      name: model.name,
      provider: model.provider,
      api_url: model.api_url,
      api_key: model.api_key,
      model_id: model.model_id,
      supports_vision: model.supports_vision,
    });
    setShowForm(true);
  };

  /** 提交表单（新增或编辑） */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingModel) {
        const updates: ModelUpdateParams = {};
        if (formData.name !== editingModel.name) updates.name = formData.name;
        if (formData.provider !== editingModel.provider) updates.provider = formData.provider;
        if (formData.api_url !== editingModel.api_url) updates.api_url = formData.api_url;
        if (formData.api_key !== editingModel.api_key) updates.api_key = formData.api_key;
        if (formData.model_id !== editingModel.model_id) updates.model_id = formData.model_id;
        if (formData.supports_vision !== editingModel.supports_vision) updates.supports_vision = formData.supports_vision;
        await updateModel(editingModel.id, updates);
        toast.success('模型更新成功');
      } else {
        await createModel(formData);
        toast.success('模型创建成功');
      }
      setShowForm(false);
      await loadModels();
    } catch (e: any) {
      toast.error(e.message || '操作失败');
    }
  };

  /** 删除模型 */
  const handleDelete = async (model: AdminModel) => {
    if (!confirm(`确定要删除模型「${model.name}」吗？`)) return;
    try {
      await deleteModel(model.id);
      toast.success('模型已删除');
      await loadModels();
    } catch (e: any) {
      toast.error(e.message || '删除失败');
    }
  };

  return (
    <div>
      {/* 页面标题 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">模型管理</h1>
          <p className="text-sm text-muted-foreground mt-1">管理 LLM 模型配置，新增的模型将在前端可用</p>
        </div>
        <Button onClick={handleAdd} className="gap-1">
          <PlusIcon className="size-4" />
          新增模型
        </Button>
      </div>

      {/* 新增/编辑表单 */}
      {showForm && (
        <div className="mb-6 rounded-lg border border-border bg-card p-4">
          <h3 className="text-lg font-medium mb-4">{editingModel ? '编辑模型' : '新增模型'}</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">名称</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="例如: GPT-4o"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Provider</label>
              <select
                value={formData.provider}
                onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="custom">Custom (OpenAI 兼容)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">API URL</label>
              <input
                type="text"
                value={formData.api_url}
                onChange={(e) => setFormData({ ...formData, api_url: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="例如: https://api.openai.com/v1"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Model ID</label>
              <input
                type="text"
                value={formData.model_id}
                onChange={(e) => setFormData({ ...formData, model_id: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="例如: gpt-4o"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">视觉能力</label>
              <select
                value={
                  formData.supports_vision === null || formData.supports_vision === undefined
                    ? 'auto'
                    : formData.supports_vision
                      ? 'true'
                      : 'false'
                }
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    supports_vision:
                      e.target.value === 'auto'
                        ? null
                        : e.target.value === 'true',
                  })
                }
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="auto">自动判断</option>
                <option value="true">强制支持</option>
                <option value="false">强制不支持</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium mb-1">API Key</label>
              <input
                type="password"
                value={formData.api_key}
                onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="sk-..."
                required={!editingModel}
              />
            </div>
            <div className="col-span-2 flex gap-2 justify-end">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>取消</Button>
              <Button type="submit">{editingModel ? '保存修改' : '创建模型'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* 模型列表 */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">加载中...</div>
      ) : models.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">暂无模型，请点击「新增模型」添加</div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium">名称</th>
                <th className="text-left px-4 py-3 font-medium">Provider</th>
                <th className="text-left px-4 py-3 font-medium">API URL</th>
                <th className="text-left px-4 py-3 font-medium">Model ID</th>
                <th className="text-center px-4 py-3 font-medium">视觉</th>
                <th className="text-center px-4 py-3 font-medium">状态</th>
                <th className="text-right px-4 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {models.map((model) => (
                <tr key={model.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{model.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{model.provider}</td>
                  <td className="px-4 py-3 text-muted-foreground truncate max-w-[200px]">{model.api_url}</td>
                  <td className="px-4 py-3 font-mono text-xs">{model.model_id}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn(
                      "inline-block px-2 py-0.5 rounded-full text-xs font-medium",
                      model.supports_vision === true
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                        : model.supports_vision === false
                          ? "bg-zinc-100 text-zinc-700 dark:bg-zinc-900/30 dark:text-zinc-400"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                    )}>
                      {model.supports_vision === true ? '手动开启' : model.supports_vision === false ? '手动关闭' : '自动'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn(
                      "inline-block px-2 py-0.5 rounded-full text-xs font-medium",
                      model.enabled
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                    )}>
                      {model.enabled ? '启用' : '禁用'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => handleEdit(model)}>
                        <PencilIcon className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={() => handleDelete(model)}>
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
