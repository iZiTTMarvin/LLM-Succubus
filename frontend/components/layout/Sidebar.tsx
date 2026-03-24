"use client";

import { useState } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import {
  SearchIcon,
  PlusIcon,
  Trash2Icon,
  MessageSquareIcon,
  SettingsIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { cn } from '@/lib/utils';

export function Sidebar() {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteConversationId, setPendingDeleteConversationId] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const {
    conversations,
    currentConversationId,
    setCurrentConversation,
    createConversation,
    deleteConversation,
    fetchMessages,
    selectedModelId,
  } = useChatStore();
  const { logout } = useAuth();
  const router = useRouter();

  // 过滤对话
  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 选择对话
  const handleSelectConversation = async (id: string) => {
    setCurrentConversation(id);
    await fetchMessages(id);
  };

  // 新建对话
  const handleNewConversation = async () => {
    const id = await createConversation(selectedModelId || undefined);
    if (id) {
      await fetchMessages(id);
    }
  };

  const openDeleteConfirm = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setPendingDeleteConversationId(id);
    setIsConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteConversationId) return;

    await deleteConversation(pendingDeleteConversationId);

    if (currentConversationId === pendingDeleteConversationId) {
      setCurrentConversation(null);
    }

    setPendingDeleteConversationId(null);
  };

  const handleOpenChange = (open: boolean) => {
    setIsConfirmOpen(open);
    if (!open) {
      setPendingDeleteConversationId(null);
    }
  };

  // 登出
  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <>
      <div className="flex flex-col h-full">
        {/* 搜索框 */}
        <div className="p-3">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索对话..."
              className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        {/* 新建对话按钮 */}
        <div className="px-3 pb-3">
          <Button
            onClick={handleNewConversation}
            className="w-full justify-start gap-2"
            variant="outline"
          >
            <PlusIcon className="size-4" />
            新建对话
          </Button>
        </div>

        {/* 对话列表 */}
        <div className="flex-1 overflow-y-auto px-2">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground text-sm">
              <MessageSquareIcon className="size-8 mb-2 opacity-50" />
              <p>暂无对话</p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredConversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv.id)}
                  className={cn(
                    "group flex items-center justify-between rounded-md px-3 py-2 text-sm cursor-pointer transition-colors",
                    currentConversationId === conv.id
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="flex-1 truncate">
                    <p className="truncate font-medium">{conv.title || '新对话'}</p>
                    <p className="text-xs text-muted-foreground/60 truncate">
                      {new Date(conv.updated_at).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                  <button
                    onClick={(e) => openDeleteConfirm(e, conv.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-destructive transition-opacity"
                    aria-label="删除对话"
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 底部用户信息 */}
        <div className="p-3 border-t border-border space-y-2">
          {/* 管理员入口 */}
          {useChatStore.getState().user?.role === 'admin' && (
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start gap-2 text-xs"
              onClick={() => router.push('/admin')}
            >
              <SettingsIcon className="size-3.5" />
              管理后台
            </Button>
          )}
          <div className="flex items-center justify-between">
            <div className="flex-1 truncate">
              <p className="text-sm font-medium truncate">{useChatStore.getState().user?.username || '用户'}</p>
            </div>
            <Button
              onClick={handleLogout}
              variant="ghost"
              size="sm"
              className="text-xs"
            >
              登出
            </Button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={isConfirmOpen}
        onOpenChange={handleOpenChange}
        title="删除对话？"
        description="删除后将无法恢复该对话的全部消息记录。"
        cancelText="取消"
        confirmText="确定删除"
        variant="danger"
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
