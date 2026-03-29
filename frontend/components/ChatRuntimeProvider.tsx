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
import {
  getImageDataBase64FromAttachmentContent,
  getImageDataBase64FromSource,
  getImageMimeTypeFromName,
  isRemoteHttpUrl,
} from "@/lib/utils";

type ImageAttachmentPayload = { type: "image"; name: string; data_b64: string };
type FileAttachmentPayload = { type: "file"; name: string; data_b64: string };
type AttachmentPayload = ImageAttachmentPayload | FileAttachmentPayload;

type RuntimeImageAttachment = {
  id: string;
  type: "image";
  name: string;
  contentType: string;
  content: Array<{ type: "image"; image: string }>;
  status: { type: "complete" };
};

type RuntimeDocumentAttachment = {
  id: string;
  type: "document";
  name: string;
  contentType: string;
  content: Array<{ type: "text"; text: string }>;
  status: { type: "complete" };
};

type RuntimeAttachment = RuntimeImageAttachment | RuntimeDocumentAttachment;

type ImageLikeObject = {
  data_b64?: unknown;
  data_url?: unknown;
  dataUrl?: unknown;
  src?: unknown;
  url?: unknown;
  name?: unknown;
  file?: unknown;
};

type ImagePartLike = {
  type?: unknown;
  image?: unknown;
};

type AttachmentLike = {
  type?: unknown;
  name?: unknown;
  file?: unknown;
  content?: Array<{ type?: string; image?: string; text?: string }>;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isImagePartLike(value: unknown): value is ImagePartLike {
  return isObject(value);
}

function isImageLikeObject(value: unknown): value is ImageLikeObject {
  return isObject(value);
}

function isAttachmentLike(value: unknown): value is AttachmentLike {
  return isObject(value);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1] || result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function inferImageName(rawName: unknown, index: number): string {
  if (typeof rawName === "string" && rawName.trim()) {
    return rawName;
  }
  return `image-${index + 1}.png`;
}

function parseImageSourceString(input: string, index: number): string {
  if (isRemoteHttpUrl(input)) {
    throw new Error(`第 ${index + 1} 个图片附件暂不支持远程 URL，请重新选择本地图片`);
  }

  const data_b64 = getImageDataBase64FromSource(input);
  if (!data_b64) {
    throw new Error(`第 ${index + 1} 个图片附件格式不受支持`);
  }

  return data_b64;
}

async function normalizeImagePart(part: unknown, index: number): Promise<ImageAttachmentPayload | null> {
  if (!isImagePartLike(part) || part.type !== "image") {
    return null;
  }

  const imageSource = part.image ?? part;

  if (imageSource instanceof File) {
    const data_b64 = await fileToBase64(imageSource);
    return {
      type: "image",
      name: inferImageName(imageSource.name, index),
      data_b64,
    };
  }

  if (typeof imageSource === "string") {
    return {
      type: "image",
      name: inferImageName(undefined, index),
      data_b64: parseImageSourceString(imageSource, index),
    };
  }

  if (isImageLikeObject(imageSource)) {
    if (typeof imageSource.data_b64 === "string" && imageSource.data_b64.trim()) {
      return {
        type: "image",
        name: inferImageName(imageSource.name, index),
        data_b64: imageSource.data_b64,
      };
    }

    const dataUrlCandidate =
      typeof imageSource.data_url === "string"
        ? imageSource.data_url
        : typeof imageSource.dataUrl === "string"
          ? imageSource.dataUrl
          : typeof imageSource.src === "string"
            ? imageSource.src
            : typeof imageSource.url === "string"
              ? imageSource.url
              : null;

    if (dataUrlCandidate) {
      return {
        type: "image",
        name: inferImageName(imageSource.name, index),
        data_b64: parseImageSourceString(dataUrlCandidate, index),
      };
    }

    if (imageSource.file instanceof File) {
      const data_b64 = await fileToBase64(imageSource.file);
      return {
        type: "image",
        name: inferImageName(imageSource.file.name || imageSource.name, index),
        data_b64,
      };
    }
  }

  throw new Error(`第 ${index + 1} 个图片附件缺少可识别的数据源`);
}

async function extractImageAttachments(parts: AppendMessage["content"]): Promise<ImageAttachmentPayload[]> {
  const attachments: ImageAttachmentPayload[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const attachment = await normalizeImagePart(parts[index], index);
    if (attachment) {
      attachments.push(attachment);
    }
  }
  return attachments;
}

const SUPPORTED_TEXT_FILE_EXTENSIONS = new Set<string>([".json", ".md", ".py"]);

function getLowerFileExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf(".");
  if (lastDotIndex < 0) {
    return "";
  }
  return fileName.slice(lastDotIndex).toLowerCase();
}

function inferTextFileContentTypeFromName(name: string | undefined): string {
  const lower = (name ?? "").toLowerCase();
  if (lower.endsWith(".json")) {
    return "text/json";
  }
  if (lower.endsWith(".md")) {
    return "text/markdown";
  }
  return "text/plain";
}

function isSupportedTextFileName(fileName: string): boolean {
  return SUPPORTED_TEXT_FILE_EXTENSIONS.has(getLowerFileExtension(fileName));
}

function inferFileName(rawName: unknown, index: number): string {
  if (typeof rawName === "string" && rawName.trim()) {
    return rawName;
  }
  return `file-${index + 1}`;
}

function unwrapAttachmentText(text: string): string {
  const match = text.match(/^<attachment name=[^\n>]+>\s*([\s\S]*?)\s*<\/attachment>\s*$/i);
  return match ? match[1] : text;
}

function getTextFromAttachmentContent(content: AttachmentLike["content"]): string | null {
  const textPart = content?.find((part) => part?.type === "text" && typeof part.text === "string");
  return typeof textPart?.text === "string" ? textPart.text : null;
}

async function extractAttachmentsFromMessage(message: AppendMessage): Promise<AttachmentPayload[]> {
  const runtimeAttachments = message.attachments ?? [];
  const attachments: AttachmentPayload[] = [];

  for (let index = 0; index < runtimeAttachments.length; index += 1) {
    const attachment = runtimeAttachments[index];
    if (!isAttachmentLike(attachment)) {
      continue;
    }

    if (attachment.type === "image") {
      if (attachment.file instanceof File) {
        attachments.push({
          type: "image",
          name: inferImageName(attachment.file.name || attachment.name, index),
          data_b64: await fileToBase64(attachment.file),
        });
        continue;
      }

      const data_b64 = getImageDataBase64FromAttachmentContent(attachment.content);
      if (!data_b64) {
        throw new Error(`第 ${index + 1} 个图片附件缺少可识别的数据源`);
      }

      attachments.push({
        type: "image",
        name: inferImageName(attachment.name, index),
        data_b64,
      });
      continue;
    }

    if (attachment.type === "document" || attachment.type === "file") {
      const name = inferFileName(attachment.file instanceof File ? attachment.file.name : attachment.name, index);
      if (!isSupportedTextFileName(name)) {
        throw new Error(`第 ${index + 1} 个文件附件暂仅支持上传 json/md/py：${name}`);
      }

      let file: File | null = attachment.file instanceof File ? attachment.file : null;

      if (!file) {
        const wrappedText = getTextFromAttachmentContent(attachment.content);
        if (!wrappedText) {
          throw new Error(`第 ${index + 1} 个文件附件缺少可识别的数据源`);
        }
        file = new File([unwrapAttachmentText(wrappedText)], name, {
          type: inferTextFileContentTypeFromName(name),
        });
      }

      attachments.push({
        type: "file",
        name,
        data_b64: await fileToBase64(file),
      });
      continue;
    }
  }

  if (attachments.length > 0) {
    return attachments;
  }

  return extractImageAttachments(message.content);
}

/**
  * 将 store Message 转换为 assistant-ui ThreadMessageLike
  * 对 assistant 消息：若 content 含 <think> 标签（DB 历史消息），一次性解析并移除
  * 若已由流式解析分离（thinkingContent 存在），content 已是纯可见内容，直接用
  */
function buildRuntimeAttachments(attachments?: AttachmentPayload[]): RuntimeAttachment[] | undefined {
  const runtimeAttachments: RuntimeAttachment[] = [];

  for (let index = 0; index < (attachments?.length ?? 0); index += 1) {
    const attachment = attachments?.[index];
    if (!attachment) {
      continue;
    }

    if (attachment.type === "image") {
      runtimeAttachments.push({
        id: `img-${index}-${attachment.name}`,
        type: "image" as const,
        name: attachment.name,
        contentType: getImageMimeTypeFromName(attachment.name),
        content: [
          {
            type: "image" as const,
            image: `data:${getImageMimeTypeFromName(attachment.name)};base64,${attachment.data_b64}`,
          },
        ],
        status: { type: "complete" as const },
      });
      continue;
    }

    runtimeAttachments.push({
      id: `file-${index}-${attachment.name}`,
      type: "document" as const,
      name: attachment.name,
      contentType: inferTextFileContentTypeFromName(attachment.name),
      content: [{ type: "text" as const, text: "" }],
      status: { type: "complete" as const },
    });
  }

  return runtimeAttachments.length > 0 ? runtimeAttachments : undefined;
}

function convertMessage(message: {
  id: string;
  role: "user" | "assistant";
  content: string;
  thinkingContent?: string;
  attachments?: AttachmentPayload[];
}): ThreadMessageLike {
  const runtimeAttachments = buildRuntimeAttachments(message.attachments);

  if (message.role === "assistant") {
    const hasThinkTag = /<think>/i.test(message.content);
    if (hasThinkTag && !message.thinkingContent) {
      const parsed = parseThinkingFromText(message.content);
      return {
        id: message.id,
        role: message.role,
        content: [{ type: "text", text: parsed.visibleContent }],
        attachments: runtimeAttachments,
      };
    }
  }
  return {
    id: message.id,
    role: message.role,
    content: [{ type: "text", text: message.content }],
    attachments: runtimeAttachments,
  };
}

export function ChatRuntimeProvider({ children }: { children: ReactNode }) {
  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);

  const abortControllerRef = useRef<AbortController | null>(null);

  const streamWithThinkingParse = useCallback(
    async (
      userContent: string,
      modelId: string,
      convId: string,
      requestOptions?: {
        attachments?: Array<{ type: string; name: string; data_b64: string }>;
        regenerateMessageId?: string;
      },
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

      const tagParser = new StreamThinkingParser();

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

      const handleParserOutput = (visibleDelta: string, thinkingDelta: string) => {
        let extra: Partial<{
          isThinking: boolean;
          thinkingStartTime: number;
          thinkingElapsed: number | null;
        }> | undefined;

        if (thinkingDelta) {
          thinkingContent += thinkingDelta;
          if (!thinkingStartTime) {
            thinkingStartTime = Date.now();
            extra = { isThinking: true, thinkingStartTime };
          }
        }

        if (visibleDelta) {
          visibleContent += visibleDelta;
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
        requestOptions,
        {
          onChunk: (text) => {
            if (hasFieldLevelThinking) {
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

            const { visibleDelta, thinkingDelta } = tagParser.processChunk(text);
            handleParserOutput(visibleDelta, thinkingDelta);
          },
          onThinkingChunk: (text) => {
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

      if (!hasFieldLevelThinking) {
        const { visibleDelta, thinkingDelta } = tagParser.flush();
        handleParserOutput(visibleDelta, thinkingDelta);
      }

      if (thinkingStartTime && !thinkingPhaseEnded) {
        const elapsed = Date.now() - thinkingStartTime;
        updateStore({ isThinking: false, thinkingElapsed: elapsed });
      } else if (thinkingContent && !thinkingPhaseEnded) {
        updateStore({ isThinking: false });
      }
    },
    []
  );

  const onNew = useCallback(
    async (appendMessage: AppendMessage) => {
      const store = useChatStore.getState();

      const textPart = appendMessage.content.find((p) => p.type === "text");
      const content = textPart && textPart.type === "text" ? textPart.text : "";

      if (!store.selectedModelId) {
        toast.error("请先选择一个模型");
        return;
      }

      let attachments: AttachmentPayload[] = [];
      try {
        attachments = await extractAttachmentsFromMessage(appendMessage);
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "附件处理失败，请重新选择后再试";
        toast.error(errorMessage);
        return;
      }

      if (!content.trim() && attachments.length === 0) {
        return;
      }

      let convId = store.currentConversationId;
      if (!convId) {
        convId = await store.createConversation(store.selectedModelId);
        if (!convId) {
          return;
        }
      }

      const userMessageId = nanoid();
      store.addMessage({
        id: userMessageId,
        role: "user",
        content,
        attachments: attachments.length > 0 ? attachments : undefined,
      });

      abortControllerRef.current = new AbortController();
      store.setIsStreaming(true);
      let shouldRestoreMessages = false;

      try {
        await streamWithThinkingParse(
          content,
          store.selectedModelId,
          convId,
          {
            attachments: attachments.length > 0 ? attachments : undefined,
          },
        );
      } catch (error: unknown) {
        shouldRestoreMessages = true;
        if (!(error instanceof Error) || error.name !== "AbortError") {
          toast.error(error instanceof Error ? error.message : "聊天请求失败，请重试");
        }
      } finally {
        useChatStore.getState().setIsStreaming(false);
        if (shouldRestoreMessages) {
          await useChatStore.getState().fetchMessages(convId);
        }
        await useChatStore.getState().fetchConversations();
      }
    },
    [streamWithThinkingParse]
  );

  const onReload = useCallback(
    async (parentId: string | null) => {
      const store = useChatStore.getState();
      const msgs = store.messages;

      const parentIndex = parentId ? msgs.findIndex((m) => m.id === parentId) : -1;
      let targetUserIndex = -1;

      if (parentIndex >= 0) {
        for (let index = parentIndex; index >= 0; index -= 1) {
          if (msgs[index].role === "user") {
            targetUserIndex = index;
            break;
          }
        }
      } else {
        for (let index = msgs.length - 1; index >= 0; index -= 1) {
          if (msgs[index].role === "user") {
            targetUserIndex = index;
            break;
          }
        }
      }

      const userMsg = targetUserIndex >= 0 ? msgs[targetUserIndex] : undefined;
      if (!userMsg) {
        toast.error("找不到用户消息，无法重新生成");
        return;
      }

      if (!store.selectedModelId || !store.currentConversationId) {
        toast.error("请先选择模型并打开对话");
        return;
      }

      const trimIndex = targetUserIndex + 1;
      useChatStore.setState({ messages: msgs.slice(0, trimIndex) });

      const reloadAttachments = userMsg.attachments ?? [];

      abortControllerRef.current = new AbortController();
      store.setIsStreaming(true);
      let shouldRestoreMessages = false;

      try {
        await streamWithThinkingParse(
          userMsg.content,
          store.selectedModelId,
          store.currentConversationId,
          {
            attachments: reloadAttachments.length > 0 ? reloadAttachments : undefined,
            regenerateMessageId: userMsg.id,
          },
        );
      } catch (error: unknown) {
        shouldRestoreMessages = true;
        if (!(error instanceof Error) || error.name !== "AbortError") {
          toast.error(error instanceof Error ? error.message : "重新生成失败");
        }
      } finally {
        useChatStore.getState().setIsStreaming(false);
        if (shouldRestoreMessages) {
          await useChatStore.getState().fetchMessages(store.currentConversationId);
        }
        await useChatStore.getState().fetchConversations();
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
    setMessages: (nextMessages) => {
      useChatStore.setState({ messages: [...nextMessages] });
    },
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
