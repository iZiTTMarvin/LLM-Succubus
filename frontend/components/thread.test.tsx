import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { handlePasteMock, addFilesWithLimitMock, auiStateRef, chatStoreRef } = vi.hoisted(() => ({
  handlePasteMock: vi.fn(async (_event: unknown) => true),
  addFilesWithLimitMock: vi.fn(async (_files: unknown) => true),
  auiStateRef: {
    current: {
      thread: {
        isEmpty: true,
        isRunning: false,
        capabilities: { edit: false, switchToBranch: false } as {
          edit: boolean;
          switchToBranch?: boolean;
        },
      },
      message: {
        role: "assistant",
        composer: { isEditing: false },
        content: [] as Array<{ type: string; text?: string }>,
        attachments: [] as Array<{ type: string; name: string }>,
        id: "1",
        isCopied: false,
        branchCount: 1,
      } as {
        role: string;
        composer: { isEditing: boolean };
        content: Array<{ type: string; text?: string }>;
        attachments: Array<{ type: string; name: string }>;
        id: string;
        isCopied: boolean;
        branchCount?: number;
      },
    },
  },
  chatStoreRef: {
    current: {
      messages: [],
    },
  },
}));

vi.mock("@/components/useComposerAttachmentLimit", () => ({
  useComposerAttachmentLimit: () => ({
    addFilesWithLimit: addFilesWithLimitMock,
    handlePaste: handlePasteMock,
    currentImageCount: 0,
  }),
}));

vi.mock("@/components/attachment", () => ({
  ComposerAddAttachment: () => <button>Add</button>,
  ComposerAttachments: () => <div>Attachments</div>,
  UserMessageAttachments: () => <div className="aui-user-message-attachments-end">UserAttachments</div>,
}));

vi.mock("@/components/markdown-text", () => ({ MarkdownText: () => <div /> }));
vi.mock("@/components/tool-fallback", () => ({ ToolFallback: () => <div /> }));
vi.mock("@/components/tooltip-icon-button", () => ({ TooltipIconButton: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock("@/components/TypingIndicator", () => ({ TypingIndicator: () => <div /> }));
vi.mock("@/components/LoadingOrb", () => ({ LoadingOrb: () => <div /> }));
vi.mock("@/components/WelcomeTypewriter", () => ({ WelcomeTypewriter: () => <div /> }));
vi.mock("@/components/ThinkingBlock", () => ({ ThinkingBlock: () => <div /> }));
vi.mock("@/components/ui/button", () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock("@/lib/utils", () => ({ cn: (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ") }));
vi.mock("@/stores/chatStore", () => ({
  useChatStore: (selector?: (state: typeof chatStoreRef.current) => unknown) =>
    selector ? selector(chatStoreRef.current) : chatStoreRef.current,
}));

vi.mock("@assistant-ui/react", () => ({
  ComposerPrimitive: {
    Root: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    AttachmentDropzone: ({ children }: any) => <div>{children}</div>,
    Input: ({ addAttachmentOnPaste: _addAttachmentOnPaste, ...props }: any) => (
      <textarea aria-label="Message input" {...props} />
    ),
    Send: ({ children }: any) => <div>{children}</div>,
    Cancel: ({ children }: any) => <div>{children}</div>,
  },
  ThreadPrimitive: {
    Root: ({ children }: any) => <div>{children}</div>,
    Viewport: ({ children }: any) => <div>{children}</div>,
    Messages: ({ children }: any) => <div>{children()}</div>,
    ViewportFooter: ({ children }: any) => <div>{children}</div>,
    ScrollToBottom: ({ children }: any) => <div>{children}</div>,
    Suggestions: ({ children }: any) => <div>{children()}</div>,
  },
  AuiIf: ({ children }: any) => <>{typeof children === "function" ? children() : children}</>,
  MessagePrimitive: {
    Root: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    Parts: () => <div />,
    Error: ({ children }: any) => <div>{children}</div>,
  },
  ErrorPrimitive: { Root: ({ children }: any) => <div>{children}</div>, Message: () => <div /> },
  SuggestionPrimitive: {
    Trigger: ({ children }: any) => <div>{children}</div>,
    Title: () => <div />,
    Description: () => <div />,
  },
  ActionBarPrimitive: {
    Root: ({ children }: any) => <div>{children}</div>,
    Copy: ({ children }: any) => <div>{children}</div>,
    Reload: ({ children }: any) => <div>{children}</div>,
    ExportMarkdown: ({ children }: any) => <div>{children}</div>,
    Edit: ({ children }: any) => <div>{children}</div>,
  },
  ActionBarMorePrimitive: {
    Root: ({ children }: any) => <div>{children}</div>,
    Trigger: ({ children }: any) => <div>{children}</div>,
    Content: ({ children }: any) => <div>{children}</div>,
    Item: ({ children }: any) => <div>{children}</div>,
  },
  BranchPickerPrimitive: {
    Root: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    Previous: ({ children }: any) => <div>{children}</div>,
    Next: ({ children }: any) => <div>{children}</div>,
    Number: () => <span>1</span>,
    Count: () => <span>1</span>,
  },
  useAuiState: vi.fn((selector: (state: any) => unknown) => selector(auiStateRef.current)),
}));

import { Thread } from "@/components/thread";

describe("Thread composer paste handling", () => {
  beforeEach(() => {
    handlePasteMock.mockClear();
    addFilesWithLimitMock.mockClear();
    auiStateRef.current = {
      thread: { isEmpty: false, isRunning: false, capabilities: { edit: false } },
      message: {
        role: "assistant",
        composer: { isEditing: false },
        content: [],
        attachments: [],
        id: "1",
        isCopied: false,
      },
    };
    chatStoreRef.current = { messages: [] };
  });

  it("disables built-in paste attachments and delegates paste events to the shared hook", () => {
    render(<Thread />);

    const input = screen.getByLabelText("Message input");
    const preventDefault = vi.fn();
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { files: [new File(["image"], "paste.png", { type: "image/png" })] },
    });
    Object.defineProperty(event, "preventDefault", { value: preventDefault });

    fireEvent(input, event);

    expect(handlePasteMock).toHaveBeenCalledTimes(1);
    expect(handlePasteMock.mock.calls[0]?.[0]).toMatchObject({
      clipboardData: {
        files: expect.any(Array),
      },
    });
  });

  it("renders user image-only messages without a text bubble", () => {
    auiStateRef.current = {
      thread: { isEmpty: false, isRunning: false, capabilities: { edit: false } },
      message: {
        role: "user",
        composer: { isEditing: false },
        content: [],
        attachments: [{ type: "image", name: "image.png" }],
        id: "user-image-only",
        isCopied: false,
      },
    };

    render(<Thread />);

    expect(document.querySelector('[data-role="user"]')).toHaveAttribute("data-layout", "attachments-only");
    expect(document.querySelector(".aui-user-message-content-wrapper")).toBeNull();
  });

  it("renders user text-only messages with a text bubble", () => {
    auiStateRef.current = {
      thread: { isEmpty: false, isRunning: false, capabilities: { edit: false } },
      message: {
        role: "user",
        composer: { isEditing: false },
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        id: "user-text-only",
        isCopied: false,
      },
    };

    render(<Thread />);

    expect(document.querySelector('[data-role="user"]')).toHaveAttribute("data-layout", "text-only");
    expect(document.querySelector(".aui-user-message-content-wrapper")).not.toBeNull();
  });

  it("renders user image-and-text messages with attachments above the text bubble", () => {
    auiStateRef.current = {
      thread: { isEmpty: false, isRunning: false, capabilities: { edit: false } },
      message: {
        role: "user",
        composer: { isEditing: false },
        content: [{ type: "text", text: "caption" }],
        attachments: [{ type: "image", name: "image.png" }],
        id: "user-mixed",
        isCopied: false,
      },
    };

    render(<Thread />);

    const userMessage = document.querySelector('[data-role="user"]');
    const attachments = document.querySelector(".aui-user-message-attachments-end");
    const contentWrapper = document.querySelector(".aui-user-message-content-wrapper");

    expect(userMessage).toHaveAttribute("data-layout", "attachments-with-text");
    expect(attachments).not.toBeNull();
    expect(contentWrapper).not.toBeNull();
    expect(attachments?.compareDocumentPosition(contentWrapper as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("preserves current attachments when dropped files exceed the image limit", () => {
    addFilesWithLimitMock.mockResolvedValueOnce(false);
    render(<Thread />);

    const shell = screen.getByTestId("composer-shell");
    const preventDefault = vi.fn();
    const file = new File(["image"], "overflow.png", { type: "image/png" });
    const event = new Event("drop", { bubbles: true, cancelable: true });

    Object.defineProperty(event, "dataTransfer", {
      value: {
        files: [file],
      },
    });
    Object.defineProperty(event, "preventDefault", { value: preventDefault });

    fireEvent(shell, event);

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(addFilesWithLimitMock).toHaveBeenCalledWith([file]);
  });

  it("does not render the edit action when the runtime does not support editing", () => {
    auiStateRef.current = {
      thread: { isEmpty: false, isRunning: false, capabilities: { edit: false } },
      message: {
        role: "user",
        composer: { isEditing: false },
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        id: "user-no-edit",
        isCopied: false,
      },
    };

    render(<Thread />);

    expect(document.querySelector(".aui-user-action-edit")).toBeNull();
  });

  it("does not render branch controls when the runtime does not support branch switching", () => {
    auiStateRef.current = {
      thread: { isEmpty: false, isRunning: false, capabilities: { edit: false, switchToBranch: false } },
      message: {
        role: "user",
        composer: { isEditing: false },
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        id: "user-no-branch-switch",
        isCopied: false,
        branchCount: 2,
      },
    };

    render(<Thread />);

    expect(document.querySelector(".aui-user-branch-picker")).toBeNull();
  });
});
