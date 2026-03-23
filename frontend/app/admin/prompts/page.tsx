"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { PlusIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import {
  fetchAdminPrompts,
  createPrompt,
  updatePrompt,
  deletePrompt,
  fetchAdminModels,
  type AdminPrompt,
  type AdminModel,
  type PromptCreateParams,
  type PromptUpdateParams,
} from '@/services/adminApi';
import { cn } from '@/lib/utils';

/**
 * 提示词管理页面 — 列表 + 新增/编辑表单 + 删除确认
 *
 * 调用后端 /api/admin/prompts CRUD 接口
 */
export default function PromptsPage() {
  const [prompts, setPrompts] = useState<AdminPrompt[]>([]);
  const [models, setModels] = useState<AdminModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<AdminPrompt | null>(null);

  // 表单状态
  const [formData, setFormData] = useState<PromptCreateParams>({
    model_id: '',
    name: '',
    system_prompt: '',
  });

  /** 加载数据 */
  const loadData = async () => {
    try {
      setLoading(true);
      const [promptsData, modelsData] = await Promise.all([
        fetchAdminPrompts(),
        fetchAdminModels(),
      ]);
      setPrompts(promptsData);
      setModels(modelsData);
    } catch (e: any) {
      toast.error(e.message || '加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  /** 根据 model_id 查找模型名称 */
  const getModelName = (modelId: string) => {
    const model = models.find(m => m.id === modelId);
    return model?.name || modelId;
  };

  /** 打开新增表单 */
  const handleAdd = () => {
    setEditingPrompt(null);
    setFormData({ model_id: models[0]?.id || '', name: '', system_prompt: '' });
    setShowForm(true);
  };

  /** 打开编辑表单 */
  const handleEdit = (prompt: AdminPrompt) => {
    setEditingPrompt(prompt);
    setFormData({
      model_id: prompt.model_id,
      name: prompt.name,
      system_prompt: prompt.system_prompt,
    });
    setShowForm(true);
  };

  /** 提交表单 */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingPrompt) {
        const updates: PromptUpdateParams = {};
        if (formData.name !== editingPrompt.name) updates.name = formData.name;
        if (formData.system_prompt !== editingPrompt.system_prompt) updates.system_prompt = formData.system_prompt;
        await updatePrompt(editingPrompt.id, updates);
        toast.success('提示词更新成功');
      } else {
        await createPrompt(formData);
        toast.success('提示词创建成功');
      }
      setShowForm(false);
      await loadData();
    } catch (e: any) {
      toast.error(e.message || '操作失败');
    }
  };

  /** 删除提示词 */
  const handleDelete = async (prompt: AdminPrompt) => {
    if (!confirm(`确定要删除提示词「${prompt.name}」吗？`)) return;
    try {
      await deletePrompt(prompt.id);
      toast.success('提示词已删除');
      await loadData();
    } catch (e: any) {
      toast.error(e.message || '删除失败');
    }
  };

  return (
    <div>
      {/* 页面标题 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">提示词管理</h1>
          <p className="text-sm text-muted-foreground mt-1">管理系统提示词，关联模型后自动注入对话</p>
        </div>
        <Button onClick={handleAdd} className="gap-1">
          <PlusIcon className="size-4" />
          新增提示词
        </Button>
      </div>

      {/* 新增/编辑表单 */}
      {showForm && (
        <div className="mb-6 rounded-lg border border-border bg-card p-4">
          <h3 className="text-lg font-medium mb-4">{editingPrompt ? '编辑提示词' : '新增提示词'}</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">名称</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="例如: 代码助手"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">关联模型</label>
                <select
                  value={formData.model_id}
                  onChange={(e) => setFormData({ ...formData, model_id: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  required
                  disabled={!!editingPrompt}
                >
                  <option value="">选择模型</option>
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>{model.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">系统提示词内容</label>
              <textarea
                value={formData.system_prompt}
                onChange={(e) => setFormData({ ...formData, system_prompt: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-[120px] resize-y"
                placeholder="输入系统提示词内容..."
                required
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>取消</Button>
              <Button type="submit">{editingPrompt ? '保存修改' : '创建提示词'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* 提示词列表 */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">加载中...</div>
      ) : prompts.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">暂无提示词，请点击「新增提示词」添加</div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium">名称</th>
                <th className="text-left px-4 py-3 font-medium">关联模型</th>
                <th className="text-left px-4 py-3 font-medium">系统提示词</th>
                <th className="text-center px-4 py-3 font-medium">状态</th>
                <th className="text-right px-4 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {prompts.map((prompt) => (
                <tr key={prompt.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{prompt.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{getModelName(prompt.model_id)}</td>
                  <td className="px-4 py-3 text-muted-foreground truncate max-w-[300px]">
                    {prompt.system_prompt.length > 80
                      ? prompt.system_prompt.slice(0, 80) + '...'
                      : prompt.system_prompt}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn(
                      "inline-block px-2 py-0.5 rounded-full text-xs font-medium",
                      prompt.enabled
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                    )}>
                      {prompt.enabled ? '启用' : '禁用'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => handleEdit(prompt)}>
                        <PencilIcon className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" onClick={() => handleDelete(prompt)}>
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
