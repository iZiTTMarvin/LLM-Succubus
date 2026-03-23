"use client";

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { fetchUsers, type AdminUser } from '@/services/adminApi';
import { cn } from '@/lib/utils';

/**
 * 用户管理页面 — 只读列表，显示所有用户信息
 *
 * 调用后端 GET /api/admin/users 接口
 */
export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUsers = async () => {
      try {
        setLoading(true);
        const data = await fetchUsers();
        setUsers(data);
      } catch (e: any) {
        toast.error(e.message || '获取用户列表失败');
      } finally {
        setLoading(false);
      }
    };
    loadUsers();
  }, []);

  return (
    <div>
      {/* 页面标题 */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold">用户管理</h1>
        <p className="text-sm text-muted-foreground mt-1">查看所有注册用户，共 {users.length} 人</p>
      </div>

      {/* 用户列表 */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">加载中...</div>
      ) : users.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">暂无用户</div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium">用户名</th>
                <th className="text-center px-4 py-3 font-medium">角色</th>
                <th className="text-left px-4 py-3 font-medium">注册时间</th>
                <th className="text-center px-4 py-3 font-medium">状态</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{user.username}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn(
                      "inline-block px-2 py-0.5 rounded-full text-xs font-medium",
                      user.role === 'admin'
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                        : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
                    )}>
                      {user.role === 'admin' ? '管理员' : '普通用户'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {user.created_at ? new Date(user.created_at).toLocaleString('zh-CN') : '-'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={cn(
                      "inline-block px-2 py-0.5 rounded-full text-xs font-medium",
                      user.deleted_at
                        ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    )}>
                      {user.deleted_at ? '已删除' : '正常'}
                    </span>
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
