"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * 管理后台首页 — 自动重定向到模型管理页面
 */
export default function AdminPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/models');
  }, [router]);

  return null;
}
