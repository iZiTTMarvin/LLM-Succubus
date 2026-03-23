"use client";

import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { 
  ArrowLeftIcon, 
  CpuIcon, 
  MessageSquareTextIcon, 
  UsersIcon 
} from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * AdminLayout — 管理后台布局组件
 *
 * 职责：
 * - 管理员权限守卫（非 admin 重定向到主页）
 * - 左侧导航栏（模型管理、提示词管理、用户管理）
 * - 顶部导航（返回主页按钮、当前用户信息）
 */

/** 侧边导航配置 */
const navItems = [
  { href: '/admin/models', label: '模型管理', icon: CpuIcon },
  { href: '/admin/prompts', label: '提示词管理', icon: MessageSquareTextIcon },
  { href: '/admin/users', label: '用户管理', icon: UsersIcon },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // 权限守卫：未登录重定向到登录页，非管理员重定向到主页
  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (user?.role !== 'admin') {
        router.push('/');
      }
    }
  }, [isAuthenticated, isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">加载中...</div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== 'admin') {
    return null;
  }

  return (
    <div className="flex h-screen bg-background">
      {/* 侧边导航栏 */}
      <aside className="w-[220px] flex-shrink-0 border-r border-border flex flex-col bg-sidebar">
        {/* 顶部标题 */}
        <div className="p-4 border-b border-border">
          <h2 className="text-base font-semibold">管理后台</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{user?.username}</p>
        </div>

        {/* 导航链接 */}
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* 底部返回按钮 */}
        <div className="p-3 border-t border-border">
          <Button 
            variant="ghost" 
            size="sm" 
            className="w-full justify-start gap-2"
            onClick={() => router.push('/')}
          >
            <ArrowLeftIcon className="size-4" />
            返回聊天
          </Button>
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="flex-1 overflow-auto p-6">
        {children}
      </main>
    </div>
  );
}
