import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { addAttachmentMock, toastErrorMock, useAuiStateMock } = vi.hoisted(() => ({
  addAttachmentMock: vi.fn(async () => undefined),
  toastErrorMock: vi.fn(),
  useAuiStateMock: vi.fn(),
}));

vi.mock("@assistant-ui/react", () => ({
  useAui: () => ({
    composer: () => ({
      addAttachment: addAttachmentMock,
    }),
  }),
  useAuiState: (selector: (state: { composer: { attachments: Array<{ type: string }> } }) => unknown) =>
    useAuiStateMock(selector),
}));

vi.mock("sonner", () => ({
  toast: {
    error: toastErrorMock,
  },
}));

import { useComposerAttachmentLimit } from "@/components/useComposerAttachmentLimit";

describe("useComposerAttachmentLimit", () => {
  beforeEach(() => {
    addAttachmentMock.mockClear();
    toastErrorMock.mockClear();
    useAuiStateMock.mockImplementation(
      (selector: (state: { composer: { attachments: Array<{ type: string }> } }) => unknown) =>
        selector({
          composer: {
            attachments: [
              { type: "image" },
              { type: "image" },
              { type: "image" },
              { type: "image" },
            ],
          },
        }),
    );
  });

  it("blocks pasted images over the limit and prevents the default paste flow", async () => {
    const { result } = renderHook(() => useComposerAttachmentLimit());
    const preventDefault = vi.fn();

    const handled = await result.current.handlePaste({
      clipboardData: {
        files: [{ type: "image/png", name: "extra.png" }] as unknown as FileList,
      },
      preventDefault,
    } as ClipboardEvent);

    expect(handled).toBe(true);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(addAttachmentMock).not.toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith("最多只能上传 4 张图片，请减少后重试", {
      duration: 5000,
    });
  });
});
