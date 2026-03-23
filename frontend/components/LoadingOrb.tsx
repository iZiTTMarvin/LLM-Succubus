"use client";

import type { FC } from "react";

/**
 * LoadingOrb — 加载态呼吸圆球组件
 *
 * 在 assistant 消息流式输出前（content 为空时）显示，
 * 类似 ChatGPT 的加载指示器。模型开始输出内容后自动隐藏。
 * 动画样式定义在 globals.css 中（.loading-orb + @keyframes loading-orb-pulse）。
 */
export const LoadingOrb: FC = () => {
  return (
    <div className="flex items-center py-2 px-1">
      <span className="loading-orb" />
    </div>
  );
};
