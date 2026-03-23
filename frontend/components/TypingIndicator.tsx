"use client";

import type { FC } from "react";

/**
 * 打字指示器组件 — 三个圆点 bounce 动画
 *
 * 在 assistant 消息流式输出时显示，表示正在生成回复。
 * 动画样式定义在 globals.css 中（.typing-dot + @keyframes typing-bounce）。
 */
export const TypingIndicator: FC = () => {
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground ml-1">
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
    </span>
  );
};
