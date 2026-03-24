"use client";

import { ReactNode, useCallback, useRef } from "react";
import {
  useExternalStoreRuntime,
  AssistantRuntimeProvider,
  CompositeAttachmentAdapter,
  SimpleImageAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  type ThreadMessageLike,
  type AppendMessage,
} from "@assistant-ui/react";
import { useChatStore } from "@/stores/chatStore";
import { streamChat } from "@/services/api";
import { nanoid } from "nanoid";
import { toast } from "sonner";
import { parseThinkingFromText, StreamThinkingParser } from "@/lib/parseThinking";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 将 store Message 转换为 assistant-ui ThreadMessageLike
 * 对 assistant 消息：若 content 含 <think> 标签（DB 历史消息），一次性解析并移除
 * 若已由流式解析分离（thinkingContent 存在），content 已是纯可见内容，直接用
 */
function convertMessage(message: {
  id: string;
  role: "user" | "assistant";
  content: string;
  thinkingContent?: string;
  attachments?: Array<{ type: "image" | "file"; name: string; data_b64: string }>;
}): ThreadMessageLike {
  if (message.role === "assistant") {
    // 历史消息从 DB 加载时，content 仍含 <think> 标签，需要解析
    const hasThinkTag = /<think>/i.test(message.content);
    if (hasThinkTag && !message.thinkingContent) {
      const parsed = parseThinkingFromText(message.content);
      return {
        id: message.id,
        role: message.role,
        content: [{ type: "text", text: parsed.visibleContent }],
      };
    }
  }
  return {
    id: message.id,
    role: message.role,
    content: [{ type: "text", text: message.content }],
  };
}

export function ChatRuntimeProvider({ children }: { children: ReactNode }) {
  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);

  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * 流式请求核心 — 双轨兼容解析
   *
   * Track 1（字段级）：后端 JSON SSE 已区分 type:"thinking" / type:"text"，
   *   api.ts 通过 onThinkingChunk / onChunk 分发，这里直接追加。
   * Track 2（标签级 fallback）：若整个流中未收到任何 thinking 事件，
   *   流结束后对累积的 content 执行 parseThinkingFromText 提取 <think> 标签。
   */
  const streamWithThinkingParse = useCallback(
    async (
      userContent: string,
      modelId: string,
      convId: string,
      attachments?: Array<{ type: string; name: string; data_b64: string }>,
    ) => {
      const assistantMessageId = nanoid();
      useChatStore.getState().addMessage({
        id: assistantMessageId,
        role: "assistant",
        content: "",
        thinkingContent: undefined,
        isThinking: false,
        thinkingStartTime: undefined,
        thinkingElapsed: undefined,
      });

      let visibleContent = "";
      let thinkingContent = "";
      let hasFieldLevelThinking = false;
      let thinkingStartTime: number | null = null;
      let thinkingPhaseEnded = false;

      // Track 2: 实时标签解析器（处理 <think> 嵌入在 content 中的情况）
      const tagParser = new StreamThinkingParser();

      // 更新 store 的辅助函数
      const updateStore = (extra?: Partial<{
        isThinking: boolean;
        thinkingStartTime: number;
        thinkingElapsed: number | null;
      }>) => {
        useChatStore.setState((state) => ({
          messages: state.messages.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  content: visibleContent,
                  thinkingContent: thinkingContent || undefined,
                  ...extra,
                }
              : msg
          ),
        }));
      };

      // 处理 parser 输出的通用逻辑（Track 2 标签级）
      const handleParserOutput = (visibleDelta: string, thinkingDelta: string) => {
        let extra: Partial<{
          isThinking: boolean;
          thinkingStartTime: number;
          thinkingElapsed: number | null;
        }> | undefined;

        if (thinkingDelta) {
          thinkingContent += thinkingDelta;
          if (!thinkingStartTime) {
            // 首次进入思考块
            thinkingStartTime = Date.now();
            extra = { isThinking: true, thinkingStartTime };
          }
        }

        if (visibleDelta) {
          visibleContent += visibleDelta;
          // 有可见内容且之前在思考 → 冻结计时
          if (thinkingStartTime && !thinkingPhaseEnded) {
            thinkingPhaseEnded = true;
            const elapsed = Date.now() - thinkingStartTime;
            extra = { ...extra, isThinking: false, thinkingElapsed: elapsed };
          }
        }

        if (thinkingDelta || visibleDelta) {
          updateStore(extra);
        }
      };

      await streamChat(
        userContent,
        modelId,
        convId,
        attachments,
        {
          onChunk: (text) => {
            if (hasFieldLevelThinking) {
              // Track 1 已激活，onChunk 只处理纯正文
              if (!thinkingPhaseEnded && thinkingStartTime) {
                thinkingPhaseEnded = true;
                const elapsed = Date.now() - thinkingStartTime;
                visibleContent += text;
                updateStore({ isThinking: false, thinkingElapsed: elapsed });
                return;
              }
              visibleContent += text;
              updateStore();
              return;
            }

            // Track 2: 通过 StreamThinkingParser 实时分流
            const { visibleDelta, thinkingDelta } = tagParser.processChunk(text);
            handleParserOutput(visibleDelta, thinkingDelta);
          },
          onThinkingChunk: (text) => {
            // Track 1: 字段级 thinking（reasoning_content）
            hasFieldLevelThinking = true;
            if (!thinkingStartTime) {
              thinkingStartTime = Date.now();
              thinkingContent += text;
              updateStore({ isThinking: true, thinkingStartTime });
              return;
            }
            thinkingContent += text;
            updateStore();
          },
        },
        abortControllerRef.current!.signal
      );

      // 流结束：flush 标签解析器缓冲区
      if (!hasFieldLevelThinking) {
        const { visibleDelta, thinkingDelta } = tagParser.flush();
        handleParserOutput(visibleDelta, thinkingDelta);
      }

      // 流结束：若思考阶段仍未结束，冻结计时
      if (thinkingStartTime && !thinkingPhaseEnded) {
        const elapsed = Date.now() - thinkingStartTime;
        updateStore({ isThinking: false, thinkingElapsed: elapsed });
      } else if (thinkingContent && !thinkingPhaseEnded) {
        // 安全兜底：确保 isThinking 被关闭
        updateStore({ isThinking: false });
      }
    },
    []
  );

  const onNew = useCallback(
    async (appendMessage: AppendMessage) => {
      const store = useChatStore.getState();

      const textPart = appendMessage.content.find((p) => p.type === "text");
      if (!textPart || textPart.type !== "text") return;
      const content = textPart.text;

      if (!store.selectedModelId) {
        toast.error("请先选择一个模型");
        return;
      }

      let convId = store.currentConversationId;
      if (!convId) {
        convId = await store.createConversation(store.selectedModelId);
      }

      // 提取附件
      const attachments: Array<{ type: string; name: string; data_b64: string }> = [];
      for (const part of appendMessage.content) {
        if (part.type === "image") {
          const imgData = (part as any).image;
          if (imgData && typeof imgData === "object" && typeof imgData.name === "string") {
            const b64 = await fileToBase64(imgData as File);
            attachments.push({ type: "image", name: imgData.name || "image.png", data_b64: b64 });
          }
        }
      }

      const userMessageId = nanoid();
      store.addMessage({
        id: userMessageId,
        role: "user",
        content,
        attachments: attachments.length > 0 ? (attachments as any) : undefined,
      });

      abortControllerRef.current = new AbortController();
      store.setIsStreaming(true);

      try {
        await streamWithThinkingParse(
          content,
          store.selectedModelId,
          convId,
          attachments.length > 0 ? attachments : undefined,
        );
      } catch (error: any) {
        if (error.name !== "AbortError") {
          toast.error(error.message || "聊天请求失败，请重试");
        }
      } finally {
        useChatStore.getState().setIsStreaming(false);
        useChatStore.getState().fetchConversations();
      }
    },
    [streamWithThinkingParse]
  );

  const onReload = useCallback(
    async (parentId: string | null) => {
      const store = useChatStore.getState();
      const msgs = store.messages;

      const parentIndex = msgs.findIndex((m) => m.id === parentId);
      let userMsg: typeof msgs[0] | undefined;
      if (parentIndex >= 0 && msgs[parentIndex].role === "user") {
        userMsg = msgs[parentIndex];
      } else {
        userMsg = [...msgs].reverse().find((m) => m.role === "user");
      }

      if (!userMsg) {
        toast.error("找不到用户消息，无法重新生成");
        return;
      }

      if (!store.selectedModelId || !store.currentConversationId) {
        toast.error("请先选择模型并打开对话");
        return;
      }

      const trimIndex = parentIndex >= 0 ? parentIndex + 1 : msgs.length;
      useChatStore.setState({ messages: msgs.slice(0, trimIndex) });

      abortControllerRef.current = new AbortController();
      store.setIsStreaming(true);

      try {
        await streamWithThinkingParse(
          userMsg.content,
          store.selectedModelId,
          store.currentConversationId,
        );
      } catch (error: any) {
        if (error.name !== "AbortError") {
          toast.error(error.message || "重新生成失败");
        }
      } finally {
        useChatStore.getState().setIsStreaming(false);
        useChatStore.getState().fetchConversations();
      }
    },
    [streamWithThinkingParse]
  );

  const onCancel = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      useChatStore.getState().setIsStreaming(false);
    }
  }, []);

  const runtime = useExternalStoreRuntime({
    isRunning: isStreaming,
    messages,
    convertMessage,
    onNew,
    onReload,
    onCancel,
    adapters: {
      attachments: new CompositeAttachmentAdapter([
        new SimpleImageAttachmentAdapter(),
        new SimpleTextAttachmentAdapter(),
      ]),
    },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
}
