"use client";

import { ReactNode, useCallback, useRef } from "react";
import {
  useExternalStoreRuntime,
  AssistantRuntimeProvider,
  type ThreadMessageLike,
  type AppendMessage,
} from "@assistant-ui/react";
import { useChatStore } from "@/stores/chatStore";
import { streamChat } from "@/services/api";
import { nanoid } from "nanoid";
import { toast } from "sonner";

/**
 * 将 File 对象转换为 Base64 字符串（不含 data: 前缀）
 * @param file - 要转换的文件
 * @returns Base64 编码字符串
 */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // 移除 "data:image/png;base64," 前缀，只保留纯 Base64
      const base64 = result.split(',')[1] || result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 将 Zustand store 中的 Message 转换为 assistant-ui 的 ThreadMessageLike 格式
 * @param message - Zustand store 中的消息对象
 * @returns assistant-ui 兼容的消息格式
 */
function convertMessage(message: {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Array<{ type: "image" | "file"; name: string; data_b64: string }>;
}): ThreadMessageLike {
  return {
    id: message.id,
    role: message.role,
    content: [{ type: "text", text: message.content }],
  };
}

/**
 * ChatRuntimeProvider - 将 Zustand chatStore 桥接到 @assistant-ui/react 的 runtime
 *
 * 职责：
 * - 通过 useExternalStoreRuntime 将 store 消息状态映射为 assistant-ui runtime
 * - 处理 onNew（用户发送消息）→ SSE 流式调用 FastAPI 后端
 * - 处理 onCancel（用户取消生成）→ AbortController 取消
 * - 用 AssistantRuntimeProvider 包裹子组件
 */
export function ChatRuntimeProvider({ children }: { children: ReactNode }) {
  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const selectedModelId = useChatStore((s) => s.selectedModelId);
  const currentConversationId = useChatStore((s) => s.currentConversationId);

  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * 用户发送新消息时的回调
   * 触发流程：添加用户消息 → 创建对话（如需要） → SSE 流式请求 → 更新助手消息
   */
  const onNew = useCallback(
    async (appendMessage: AppendMessage) => {
      const store = useChatStore.getState();

      // 提取文本内容
      const textPart = appendMessage.content.find((p) => p.type === "text");
      if (!textPart || textPart.type !== "text") return;
      const content = textPart.text;

      if (!store.selectedModelId) {
        toast.error("请先选择一个模型");
        return;
      }

      // 如果没有对话，创建一个
      let convId = store.currentConversationId;
      if (!convId) {
        convId = await store.createConversation(store.selectedModelId);
      }

      // 提取附件：从 appendMessage 中获取 image parts 和 file attachments
      const attachments: Array<{ type: string; name: string; data_b64: string }> = [];
      for (const part of appendMessage.content) {
        if (part.type === "image") {
          const imgData = (part as any).image;
          // image part 可能是 File 对象或 URL 字符串
          if (imgData && typeof imgData === "object" && typeof imgData.name === "string" && typeof imgData.size === "number") {
            const b64 = await fileToBase64(imgData as File);
            attachments.push({ type: "image", name: imgData.name || "image.png", data_b64: b64 });
          }
        }
      }

      // 添加用户消息到 store
      const userMessageId = nanoid();
      store.addMessage({
        id: userMessageId,
        role: "user",
        content,
        attachments: attachments.length > 0 ? attachments as any : undefined,
      });

      // 创建 AbortController 用于取消
      abortControllerRef.current = new AbortController();
      store.setIsStreaming(true);

      try {
        // 创建空的助手消息用于流式更新
        const assistantMessageId = nanoid();
        store.addMessage({
          id: assistantMessageId,
          role: "assistant",
          content: "",
        });

        let fullContent = "";

        await streamChat(
          content,
          store.selectedModelId,
          convId,
          attachments.length > 0 ? attachments : undefined,
          {
            onChunk: (chunk) => {
              fullContent += chunk;
              // 实时更新助手消息内容
              useChatStore.setState((state) => ({
                messages: state.messages.map((msg) =>
                  msg.id === assistantMessageId
                    ? { ...msg, content: fullContent }
                    : msg
                ),
              }));
            },
            onThinkingStart: () => {
              useChatStore.getState().setIsThinking(true);
            },
            onThinkingEnd: () => {
              useChatStore.getState().setIsThinking(false);
            },
          },
          abortControllerRef.current.signal
        );
      } catch (error: any) {
        if (error.name !== "AbortError") {
          toast.error(error.message || "聊天请求失败，请重试");
        }
      } finally {
        useChatStore.getState().setIsThinking(false);
        useChatStore.getState().setIsStreaming(false);
      }
    },
    [] // 无需外部依赖，所有状态通过 useChatStore.getState() 获取
  );

  /**
   * 用户点击 Refresh 按钮时的回调（重新生成 assistant 回复）
   * 逻辑：移除最后一条 assistant 消息，用最后一条 user 消息内容重新请求
   * @param parentId - 要重新生成的消息的父消息 ID
   */
  const onReload = useCallback(
    async (parentId: string | null) => {
      const store = useChatStore.getState();
      const msgs = store.messages;

      // 找到 parentId 对应的 user 消息
      const parentIndex = msgs.findIndex((m) => m.id === parentId);
      // 回退方案：如果找不到 parentId，取最后一条 user 消息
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

      // 移除 parentId 之后的所有消息（即要重新生成的 assistant 消息）
      const trimIndex = parentIndex >= 0 ? parentIndex + 1 : msgs.length;
      useChatStore.setState({
        messages: msgs.slice(0, trimIndex),
      });

      // 重新发送请求
      abortControllerRef.current = new AbortController();
      store.setIsStreaming(true);

      try {
        const assistantMessageId = nanoid();
        useChatStore.getState().addMessage({
          id: assistantMessageId,
          role: "assistant",
          content: "",
        });

        let fullContent = "";

        await streamChat(
          userMsg.content,
          store.selectedModelId,
          store.currentConversationId,
          undefined,
          {
            onChunk: (chunk) => {
              fullContent += chunk;
              useChatStore.setState((state) => ({
                messages: state.messages.map((msg) =>
                  msg.id === assistantMessageId
                    ? { ...msg, content: fullContent }
                    : msg
                ),
              }));
            },
            onThinkingStart: () => {
              useChatStore.getState().setIsThinking(true);
            },
            onThinkingEnd: () => {
              useChatStore.getState().setIsThinking(false);
            },
          },
          abortControllerRef.current.signal
        );
      } catch (error: any) {
        if (error.name !== "AbortError") {
          toast.error(error.message || "重新生成失败");
        }
      } finally {
        useChatStore.getState().setIsThinking(false);
        useChatStore.getState().setIsStreaming(false);
      }
    },
    []
  );

  /**
   * 用户取消生成时的回调
   * 通过 AbortController 中断 SSE 连接
   */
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
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
}
