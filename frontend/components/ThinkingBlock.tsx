"use client";

import { useEffect, useState, type FC } from "react";
import { ChevronDownIcon, BrainIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ThinkingBlock — 思考块组件（保留供未来真思考模型使用）
 *
 * 在 assistant 消息回答前显示「思考中」状态：
 * - 呼吸渐变动画标题
 * - 实时计时器（MM:SS 格式）
 * - 思考结束后折叠为摘要头部（可展开）
 *
 * 通过 props 驱动，不依赖 chatStore。当前未在 thread.tsx 中渲染。
 * 未来接入真思考模型（如 DeepSeek R1）时，重新在 thread.tsx 中集成并传入 props。
 */
interface ThinkingBlockProps {
  /** 是否正在思考 */
  isThinking: boolean;
  /** 思考开始时间戳（ms） */
  thinkingStartTime: number | null;
}

export const ThinkingBlock: FC<ThinkingBlockProps> = ({ isThinking, thinkingStartTime }) => {

  // 计时器状态
  const [elapsed, setElapsed] = useState(0);
  // 思考是否曾经激活过（用于控制折叠态显示）
  const [wasThinking, setWasThinking] = useState(false);
  // 折叠状态（思考结束后是否展开摘要）
  const [collapsed, setCollapsed] = useState(true);

  // 计时器：每 100ms 更新一次
  useEffect(() => {
    if (!isThinking || !thinkingStartTime) {
      return;
    }
    setWasThinking(true);
    setCollapsed(true);

    const timer = setInterval(() => {
      setElapsed(Date.now() - thinkingStartTime);
    }, 100);

    return () => clearInterval(timer);
  }, [isThinking, thinkingStartTime]);

  // 格式化计时：MM:SS
  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  // 如果从未进入思考阶段，不渲染
  if (!wasThinking && !isThinking) return null;

  // 正在思考：显示动画态
  if (isThinking) {
    return (
      <div className="thinking-block mb-3 rounded-lg border border-border/50 bg-muted/30 px-4 py-3 transition-all duration-300">
        <div className="flex items-center gap-2">
          <BrainIcon className="size-4 thinking-shimmer text-muted-foreground" />
          <span className="text-sm font-medium thinking-shimmer text-muted-foreground">
            思考中
          </span>
          <span className="thinking-dots text-muted-foreground text-sm">
            <span className="thinking-dot-char">.</span>
            <span className="thinking-dot-char">.</span>
            <span className="thinking-dot-char">.</span>
          </span>
          <span className="ml-auto text-xs font-mono text-muted-foreground/60 tabular-nums">
            {formatTime(elapsed)}
          </span>
        </div>
      </div>
    );
  }

  // 思考已结束：折叠态摘要
  return (
    <div
      className={cn(
        "thinking-block-done mb-3 rounded-lg border border-border/30 bg-muted/20 transition-all duration-500",
        collapsed ? "px-4 py-2" : "px-4 py-3"
      )}
    >
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center gap-2 text-left"
      >
        <BrainIcon className="size-3.5 text-muted-foreground/50" />
        <span className="text-xs text-muted-foreground/60">
          已思考 {formatTime(elapsed)}
        </span>
        <ChevronDownIcon
          className={cn(
            "ml-auto size-3.5 text-muted-foreground/40 transition-transform duration-200",
            !collapsed && "rotate-180"
          )}
        />
      </button>
    </div>
  );
};
