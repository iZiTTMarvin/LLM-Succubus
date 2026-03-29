import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMessagesMock, runtimeMountMock, runtimeUnmountMock, useChatStoreMock, storeState } = vi.hoisted(() => {
  const fetchMessagesMock = vi.fn();
  const runtimeMountMock = vi.fn();
  const runtimeUnmountMock = vi.fn();
  const storeState = {
    currentConversationId: "conv-restored" as string | null,
    fetchMessages: fetchMessagesMock,
  };

  return {
    fetchMessagesMock,
    runtimeMountMock,
    runtimeUnmountMock,
    storeState,
    useChatStoreMock: vi.fn((selector?: (state: typeof storeState) => unknown) =>
      selector ? selector(storeState) : storeState,
    ),
  };
});

vi.mock("@/stores/chatStore", () => ({
  useChatStore: useChatStoreMock,
}));

vi.mock("@/components/layout/Sidebar", () => ({
  Sidebar: () => <div>Sidebar</div>,
}));

vi.mock("@/components/layout/TopNav", () => ({
  TopNav: () => <div>TopNav</div>,
}));

vi.mock("@/components/thread", () => ({
  Thread: () => <div>Thread</div>,
}));

vi.mock("@/components/ChatRuntimeProvider", async () => {
  const React = await import("react");

  return {
    ChatRuntimeProvider: ({ children }: { children: React.ReactNode }) => {
      React.useEffect(() => {
        runtimeMountMock();
        return () => runtimeUnmountMock();
      }, []);

      return children;
    },
  };
});

import { AppLayout } from "@/components/layout/AppLayout";

describe("AppLayout", () => {
  beforeEach(() => {
    fetchMessagesMock.mockClear();
    runtimeMountMock.mockClear();
    runtimeUnmountMock.mockClear();
    storeState.currentConversationId = "conv-restored";
  });

  it("fetches restored conversation messages on mount", () => {
    render(<AppLayout />);

    expect(fetchMessagesMock).toHaveBeenCalledWith("conv-restored");
  });

  it("does not fetch messages when no conversation is restored", () => {
    storeState.currentConversationId = null;

    render(<AppLayout />);

    expect(fetchMessagesMock).not.toHaveBeenCalled();
  });

  it("remounts the chat runtime when switching conversations to isolate message trees", () => {
    const { rerender } = render(<AppLayout />);

    expect(runtimeMountMock).toHaveBeenCalledTimes(1);
    expect(runtimeUnmountMock).toHaveBeenCalledTimes(0);

    storeState.currentConversationId = "conv-other";
    rerender(<AppLayout />);

    expect(runtimeUnmountMock).toHaveBeenCalledTimes(1);
    expect(runtimeMountMock).toHaveBeenCalledTimes(2);
  });
});
