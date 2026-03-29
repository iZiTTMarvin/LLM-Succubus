"use client";

import { useEffect } from "react";
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { Thread } from '@/components/thread';
import { ChatRuntimeProvider } from '@/components/ChatRuntimeProvider';
import { useChatStore } from "@/stores/chatStore";

/**
 * AppLayout - 主应用布局组件
 *
 * 职责：纯布局（侧边栏 + 顶部导航 + 聊天区域）
 * 认证守卫由 page.tsx 负责，此组件不做认证检查
 * ChatRuntimeProvider 包裹 Thread，提供 assistant-ui runtime 上下文
 */
export function AppLayout() {
  const currentConversationId = useChatStore((s) => s.currentConversationId);
  const fetchMessages = useChatStore((s) => s.fetchMessages);

  useEffect(() => {
    if (!currentConversationId) {
      return;
    }

    void fetchMessages(currentConversationId);
  }, [currentConversationId, fetchMessages]);

  return (
    <div className="flex h-screen bg-background">
      {/* 侧边栏 - 260px固定宽度 */}
      <aside className="w-[260px] flex-shrink-0 border-r border-border flex flex-col bg-sidebar">
        <Sidebar />
      </aside>
      
      {/* 主内容区 */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <TopNav />
        <div className="flex-1 overflow-hidden">
          <ChatRuntimeProvider key={currentConversationId ?? "no-conversation"}>
            <Thread />
          </ChatRuntimeProvider>
        </div>
      </main>
    </div>
  );
}
