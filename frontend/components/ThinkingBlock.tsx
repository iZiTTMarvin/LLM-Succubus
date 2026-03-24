"use client";

import { useEffect, useState, type FC } from "react";
import { ChevronDownIcon, BrainIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ThinkingBlock — 思考块组件
 *
 * 显示 LLM 的思考过程（从 <think> 标签中提取）：
 * - 流式输出时：显示「思考中」动画 + 实时计时器（基于 thinkingStartTime）
 * - 思考结束后：折叠为摘要头部，显示冻结的 thinkingElapsed
 * - 历史消息（无计时数据）：显示「已深度思考」不带计时
 *
 * 关键设计：isThinking 是消息级状态（非线程级），每条消息独立
 */
interface ThinkingBlockProps {
  /** 当前消息是否处于思考阶段（消息级） */
  isThinking: boolean;
  /** 思考内容文本 */
  thinkingContent: string;
  /** 思考开始时间戳 (ms)，用于实时计时 */
  thinkingStartTime?: number | null;
  /** 思考耗时 (ms)，冻结后不再变化；null 表示 fallback 无法计时 */
  thinkingElapsed?: number | null;
}

export const ThinkingBlock: FC<ThinkingBlockProps> = ({
  isThinking,
  thinkingContent,
  thinkingStartTime,
  thinkingElapsed,
}) => {
  // 实时计时：仅在 isThinking=true 时驱动重渲染
  const [now, setNow] = useState(Date.now());
  // 折叠状态（思考结束后是否展开内容）
  const [collapsed, setCollapsed] = useState(true);

  useEffect(() => {
    if (!isThinking) return;

    // 立即刷新一次
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 100);

    return () => clearInterval(timer);
  }, [isThinking]);

  // 计算显示时间
  const getDisplayElapsed = (): number | null => {
    if (isThinking && thinkingStartTime) {
      // 实时计算
      return now - thinkingStartTime;
    }
    if (!isThinking && thinkingElapsed !== undefined && thinkingElapsed !== null) {
      // 冻结值
      return thinkingElapsed;
    }
    // 历史消息 fallback 或无计时数据
    return null;
  };

  const displayElapsed = getDisplayElapsed();

  // 格式化计时：MM:SS
  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  // 如果没有思考内容且不在思考中，不渲染
  if (!thinkingContent && !isThinking) return null;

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
          {displayElapsed !== null && (
            <span className="ml-auto text-xs font-mono text-muted-foreground/60 tabular-nums">
              {formatTime(displayElapsed)}
            </span>
          )}
        </div>
        {/* 流式输出时实时显示思考内容（可选，默认折叠） */}
        {thinkingContent && !collapsed && (
          <div className="mt-2 pt-2 border-t border-border/30 text-xs text-muted-foreground/70 whitespace-pre-wrap max-h-40 overflow-y-auto">
            {thinkingContent}
          </div>
        )}
      </div>
    );
  }

  // 思考已结束：折叠态摘要（可展开查看完整思考内容）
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
          {displayElapsed !== null
            ? `已思考 ${formatTime(displayElapsed)}`
            : "已深度思考"}
        </span>
        <ChevronDownIcon
          className={cn(
            "ml-auto size-3.5 text-muted-foreground/40 transition-transform duration-200",
            !collapsed && "rotate-180"
          )}
        />
      </button>
      {/* 展开后显示完整思考内容 */}
      {!collapsed && thinkingContent && (
        <div className="mt-2 pt-2 border-t border-border/30 text-xs text-muted-foreground/70 whitespace-pre-wrap max-h-60 overflow-y-auto">
          {thinkingContent}
        </div>
      )}
    </div>
  );
};
