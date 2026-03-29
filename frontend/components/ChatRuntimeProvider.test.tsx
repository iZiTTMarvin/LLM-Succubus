import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { runtimeConfigRef, storeState, useChatStoreMock, streamChatMock, toastErrorMock } = vi.hoisted(() => {
  const runtimeConfigRef: { current: Record<string, unknown> | null } = { current: null };
  const storeState = {
    messages: [] as Array<{
      id: string;
      role: "user" | "assistant";
      content: string;
      attachments?: Array<{ type: "image" | "file"; name: string; data_b64: string }>;
    }>,
    isStreaming: false,
    selectedModelId: "model-1",
    currentConversationId: "conv-1",
    addMessage: vi.fn(),
    createConversation: vi.fn(async () => "conv-1"),
    setIsStreaming: vi.fn(),
    fetchMessages: vi.fn(),
    fetchConversations: vi.fn(),
  };
  const useChatStoreMock = Object.assign(
    vi.fn((selector?: (state: typeof storeState) => unknown) =>
      selector ? selector(storeState) : storeState,
    ),
    {
      getState: vi.fn(() => storeState),
      setState: vi.fn(),
    },
  );

  return {
    runtimeConfigRef,
    storeState,
    useChatStoreMock,
    streamChatMock: vi.fn(async () => null),
    toastErrorMock: vi.fn(),
  };
});

vi.mock("@/stores/chatStore", () => ({
  useChatStore: useChatStoreMock,
}));

vi.mock("@/services/api", () => ({
  streamChat: streamChatMock,
}));

vi.mock("sonner", () => ({
  toast: {
    error: toastErrorMock,
  },
}));

vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "generated-id"),
}));

vi.mock("@assistant-ui/react", () => ({
  useExternalStoreRuntime: vi.fn((config) => {
    runtimeConfigRef.current = config as Record<string, unknown>;
    return { mockRuntime: true };
  }),
  AssistantRuntimeProvider: ({ children }: { children: React.ReactNode }) => children,
  CompositeAttachmentAdapter: class CompositeAttachmentAdapter {
    constructor(public adapters: unknown[]) {}
  },
  SimpleImageAttachmentAdapter: class SimpleImageAttachmentAdapter {},
  SimpleTextAttachmentAdapter: class SimpleTextAttachmentAdapter {},
}));

import { ChatRuntimeProvider } from "@/components/ChatRuntimeProvider";

describe("ChatRuntimeProvider runtime config", () => {
  beforeEach(() => {
    runtimeConfigRef.current = null;
    storeState.messages = [];
    storeState.isStreaming = false;
    storeState.selectedModelId = "model-1";
    storeState.currentConversationId = "conv-1";
    storeState.addMessage.mockClear();
    storeState.createConversation.mockClear();
    storeState.setIsStreaming.mockClear();
    storeState.fetchMessages.mockClear();
    storeState.fetchConversations.mockClear();
    useChatStoreMock.mockClear();
    useChatStoreMock.getState.mockClear();
    useChatStoreMock.setState.mockClear();
  });

  it("preserves image attachments when converting a user message", () => {
    render(
      <ChatRuntimeProvider>
        <div>child</div>
      </ChatRuntimeProvider>,
    );

    const convertMessage = runtimeConfigRef.current?.convertMessage as
      | ((message: {
          id: string;
          role: "user" | "assistant";
          content: string;
          attachments?: Array<{ type: "image" | "file"; name: string; data_b64: string }>;
        }) => { attachments?: unknown[]; content: Array<{ type: string; text?: string }> })
      | undefined;

    expect(convertMessage).toBeTypeOf("function");

    const converted = convertMessage?.({
      id: "user-1",
      role: "user",
      content: "",
      attachments: [
        {
          type: "image",
          name: "screenshot.png",
          data_b64: "abc123",
        },
      ],
    });

    expect(converted?.attachments).toEqual([
      {
        type: "image",
        name: "screenshot.png",
        content: [
          {
            type: "image",
            image: "data:image/png;base64,abc123",
          },
        ],
      },
    ]);
  });

  it("preserves the original image mime type when reconstructing history attachments", () => {
    render(
      <ChatRuntimeProvider>
        <div>child</div>
      </ChatRuntimeProvider>,
    );

    const convertMessage = runtimeConfigRef.current?.convertMessage as
      | ((message: {
          id: string;
          role: "user" | "assistant";
          content: string;
          attachments?: Array<{ type: "image" | "file"; name: string; data_b64: string }>;
        }) => { attachments?: unknown[]; content: Array<{ type: string; text?: string }> })
      | undefined;

    const converted = convertMessage?.({
      id: "history-user-jpeg",
      role: "user",
      content: "",
      attachments: [
        {
          type: "image",
          name: "history-photo.jpeg",
          data_b64: "jpeg123",
        },
      ],
    });

    expect(converted?.attachments).toEqual([
      {
        type: "image",
        name: "history-photo.jpeg",
        content: [
          {
            type: "image",
            image: "data:image/jpeg;base64,jpeg123",
          },
        ],
      },
    ]);
  });

  it("reconstructs persisted user image attachments for history reload", () => {
    render(
      <ChatRuntimeProvider>
        <div>child</div>
      </ChatRuntimeProvider>,
    );

    const convertMessage = runtimeConfigRef.current?.convertMessage as
      | ((message: {
          id: string;
          role: "user" | "assistant";
          content: string;
          attachments?: Array<{ type: "image" | "file"; name: string; data_b64: string }>;
        }) => { attachments?: unknown[]; content: Array<{ type: string; text?: string }> })
      | undefined;

    const converted = convertMessage?.({
      id: "history-user-1",
      role: "user",
      content: "",
      attachments: [
        {
          type: "image",
          name: "history.png",
          data_b64: "persisted123",
        },
      ],
    });

    expect(converted?.attachments).toEqual([
      {
        type: "image",
        name: "history.png",
        content: [
          {
            type: "image",
            image: "data:image/png;base64,persisted123",
          },
        ],
      },
    ]);
  });

  it("sends a message when text is empty but image attachments exist", async () => {
    render(
      <ChatRuntimeProvider>
        <div>child</div>
      </ChatRuntimeProvider>,
    );

    const onNew = runtimeConfigRef.current?.onNew as
      | ((message: {
          content: Array<{ type: string; text?: string }>;
          attachments?: Array<{
            type?: string;
            name?: string;
            content?: Array<{ type?: string; image?: string }>;
          }>;
        }) => Promise<void>)
      | undefined;

    expect(onNew).toBeTypeOf("function");

    await onNew?.({
      content: [],
      attachments: [
        {
          type: "image",
          name: "diagram.png",
          content: [
            {
              type: "image",
              image: "data:image/png;base64,abc123",
            },
          ],
        },
      ],
    });

    expect(storeState.addMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "user",
        content: "",
        attachments: [
          {
            type: "image",
            name: "diagram.png",
            data_b64: "abc123",
          },
        ],
      }),
    );
  });

  it("provides setMessages to the external runtime so branch switching is supported", () => {
    render(
      <ChatRuntimeProvider>
        <div>child</div>
      </ChatRuntimeProvider>,
    );

    const setMessages = runtimeConfigRef.current?.setMessages as
      | ((messages: typeof storeState.messages) => void)
      | undefined;

    expect(setMessages).toBeTypeOf("function");

    const nextMessages = [
      {
        id: "assistant-2",
        role: "assistant" as const,
        content: "历史分支回复",
      },
    ];

    setMessages?.(nextMessages);

    expect(useChatStoreMock.setState).toHaveBeenCalledWith({
      messages: nextMessages,
    });
  });
});
