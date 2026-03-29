import { beforeEach, describe, expect, it, vi } from "vitest";

const { toastErrorMock } = vi.hoisted(() => ({
  toastErrorMock: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: toastErrorMock,
  },
}));

import { useChatStore } from "@/stores/chatStore";

describe("chatStore conversation isolation", () => {
  beforeEach(() => {
    toastErrorMock.mockClear();
    localStorage.clear();
    useChatStore.setState({
      token: "test-token",
      isAuthenticated: true,
      currentConversationId: "conv-a",
      conversations: [],
      messages: [
        {
          id: "message-a",
          role: "assistant",
          content: "来自会话 A 的消息",
        },
      ],
      isStreaming: false,
    });
    vi.restoreAllMocks();
  });

  it("clears current messages immediately when switching to another conversation", () => {
    useChatStore.getState().setCurrentConversation("conv-b");

    expect(useChatStore.getState().currentConversationId).toBe("conv-b");
    expect(useChatStore.getState().messages).toEqual([]);
  });

  it("ignores stale fetchMessages results after the user has switched to another conversation", async () => {
    let resolveJson:
      | ((value: Array<{ id: string; role: "assistant"; content: string }>) => void)
      | undefined;
    const jsonPromise = new Promise<Array<{ id: string; role: "assistant"; content: string }>>((resolve) => {
      resolveJson = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: vi.fn(() => jsonPromise),
    } as unknown as Response);

    const pendingFetch = useChatStore.getState().fetchMessages("conv-a");
    useChatStore.getState().setCurrentConversation("conv-b");

    if (!resolveJson) {
      throw new Error("测试准备失败：resolveJson 未初始化");
    }

    resolveJson([
      {
        id: "message-a-restored",
        role: "assistant",
        content: "这是旧会话返回的历史消息",
      },
    ]);

    await pendingFetch;

    expect(useChatStore.getState().currentConversationId).toBe("conv-b");
    expect(useChatStore.getState().messages).toEqual([]);
  });
});
