import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { addAttachmentMock, toastErrorMock, useAuiStateMock } = vi.hoisted(() => ({
  addAttachmentMock: vi.fn(async (_file: unknown) => undefined),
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
            attachments: [],
          },
        }),
    );
  });

  it("blocks pasted images over the limit and prevents the default paste flow", async () => {
    useAuiStateMock.mockImplementationOnce(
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

    const { result } = renderHook(() => useComposerAttachmentLimit());
    const preventDefault = vi.fn();

    const handled = await result.current.handlePaste({
      clipboardData: {
        files: [{ type: "image/png", name: "extra.png" }] as unknown as FileList,
      },
      preventDefault,
    } as unknown as ClipboardEvent);

    expect(handled).toBe(true);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(addAttachmentMock).not.toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith("最多只能上传 4 张图片，请减少后重试", {
      duration: 5000,
    });
  });

  it("rejects non-image files before calling the assistant-ui attachment adapter", async () => {
    const { result } = renderHook(() => useComposerAttachmentLimit());

    const accepted = await result.current.addFilesWithLimit([
      new File(["%PDF-1.7"], "doc.pdf", { type: "application/pdf" }),
    ]);

    expect(accepted).toBe(false);
    expect(addAttachmentMock).not.toHaveBeenCalled();
    expect(toastErrorMock).toHaveBeenCalledWith("暂仅支持上传图片文件（png/jpg/jpeg/gif/webp）或文本文件（json/md/py）", {
      duration: 5000,
    });
  });

  it("normalizes image files without MIME type using the filename extension", async () => {
    const { result } = renderHook(() => useComposerAttachmentLimit());

    const accepted = await result.current.addFilesWithLimit([
      new File(["image-bytes"], "photo.png", { type: "" }),
    ]);

    expect(accepted).toBe(true);
    expect(addAttachmentMock).toHaveBeenCalledTimes(1);

    const firstCall = addAttachmentMock.mock.calls.at(0);
    expect(firstCall).toBeTruthy();
    const firstFile = firstCall![0] as unknown as File;
    expect(firstFile.type).toBe("image/png");
  });

  it("accepts supported text files and normalizes MIME type for adapter matching", async () => {
    const { result } = renderHook(() => useComposerAttachmentLimit());

    const accepted = await result.current.addFilesWithLimit([
      new File(['{"a": 1}'], "data.json", { type: "application/json" }),
    ]);

    expect(accepted).toBe(true);
    expect(addAttachmentMock).toHaveBeenCalledTimes(1);

    const firstCall = addAttachmentMock.mock.calls.at(0);
    expect(firstCall).toBeTruthy();
    const firstFile = firstCall![0] as unknown as File;
    expect(firstFile.type).toBe("text/json");
  });

  it("handles adapter errors without leaking an uncaught rejection", async () => {
    addAttachmentMock.mockRejectedValueOnce(new Error("No matching adapter found for file"));

    const { result } = renderHook(() => useComposerAttachmentLimit());

    await expect(
      result.current.addFilesWithLimit([new File(["image"], "bad.png", { type: "image/png" })]),
    ).resolves.toBe(false);

    expect(toastErrorMock).toHaveBeenCalledWith("添加附件失败：暂不支持该文件类型，请选择图片（png/jpg/jpeg/gif/webp）或文本文件（json/md/py）", {
      duration: 5000,
    });
  });
});
