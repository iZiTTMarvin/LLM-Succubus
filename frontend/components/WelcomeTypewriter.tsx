"use client";

import { useEffect, useState, useCallback, useRef, type FC } from "react";
import { useChatStore } from "@/stores/chatStore";

/**
 * 欢迎文案配置：三组随机文案，概率均衡
 * 每组包含 line1（主标题）和可选的 line2（副标题）
 */
const WELCOME_MESSAGES = [
  {
    line1: "Hello there! Welcome to the Mawen Platform!",
    line2: "How can I help you today?",
  },
  {
    line1: "准备好了，随时开始。",
    line2: "",
  },
  {
    line1: "我是马文，有什么需要帮忙的吗？",
    line2: "",
  },
];

/**
 * WelcomeTypewriter — 打字机动画欢迎语组件
 *
 * 功能：
 * - 每次新建对话时从三组文案中随机选一组
 * - 逐字打字机动画输出，节奏自然
 * - 双行文案衔接自然，第二行在第一行完成后开始
 * - currentConversationId 变化时重新触发随机与动画
 */
export const WelcomeTypewriter: FC = () => {
  const currentConversationId = useChatStore((s) => s.currentConversationId);

  // 当前选中的文案索引
  const [msgIndex, setMsgIndex] = useState(() =>
    Math.floor(Math.random() * WELCOME_MESSAGES.length)
  );
  // 第一行已显示的字符数
  const [line1Len, setLine1Len] = useState(0);
  // 第二行已显示的字符数
  const [line2Len, setLine2Len] = useState(0);
  // 是否第一行已打完
  const [line1Done, setLine1Done] = useState(false);

  // 用 ref 追踪当前的动画轮次，防止旧动画干扰新动画
  const animationKeyRef = useRef(0);

  const currentMsg = WELCOME_MESSAGES[msgIndex];

  /**
   * 重置动画状态并随机选新文案
   * 当 currentConversationId 变化时触发
   */
  const resetAnimation = useCallback(() => {
    animationKeyRef.current += 1;
    const newIndex = Math.floor(Math.random() * WELCOME_MESSAGES.length);
    setMsgIndex(newIndex);
    setLine1Len(0);
    setLine2Len(0);
    setLine1Done(false);
  }, []);

  // 监听对话切换，重置动画
  useEffect(() => {
    resetAnimation();
  }, [currentConversationId, resetAnimation]);

  // 第一行打字动画
  useEffect(() => {
    if (line1Done) return;
    const targetLen = currentMsg.line1.length;
    if (line1Len >= targetLen) {
      setLine1Done(true);
      return;
    }

    const key = animationKeyRef.current;
    // 打字速度：40-70ms/字，略有随机感
    const delay = 40 + Math.random() * 30;
    const timer = setTimeout(() => {
      // 确保当前动画轮次未被新轮次覆盖
      if (animationKeyRef.current !== key) return;
      setLine1Len((prev) => prev + 1);
    }, delay);

    return () => clearTimeout(timer);
  }, [line1Len, line1Done, currentMsg.line1, msgIndex]);

  // 第二行打字动画（第一行完成后启动）
  useEffect(() => {
    if (!line1Done || !currentMsg.line2) return;
    const targetLen = currentMsg.line2.length;
    if (line2Len >= targetLen) return;

    const key = animationKeyRef.current;
    // 第二行启动前短暂延迟 300ms，节奏自然
    const baseDelay = line2Len === 0 ? 300 : 0;
    const charDelay = 40 + Math.random() * 30;
    const timer = setTimeout(() => {
      if (animationKeyRef.current !== key) return;
      setLine2Len((prev) => prev + 1);
    }, baseDelay + charDelay);

    return () => clearTimeout(timer);
  }, [line2Len, line1Done, currentMsg.line2, msgIndex]);

  // 判断光标是否显示（在当前正在打字的行末尾闪烁）
  const isLine1Typing = !line1Done;
  const isLine2Typing = line1Done && !!currentMsg.line2 && line2Len < currentMsg.line2.length;

  return (
    <div className="flex size-full flex-col justify-center px-4">
      <h1 className="font-semibold text-2xl text-foreground">
        {currentMsg.line1.slice(0, line1Len)}
        {isLine1Typing && <span className="typewriter-cursor" />}
      </h1>
      {currentMsg.line2 && (
        <p className="text-muted-foreground text-xl mt-1">
          {line1Done ? currentMsg.line2.slice(0, line2Len) : ""}
          {isLine2Typing && <span className="typewriter-cursor" />}
        </p>
      )}
    </div>
  );
};
