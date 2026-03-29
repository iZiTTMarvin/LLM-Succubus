import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { addFilesWithLimitMock, attachmentStateRef } = vi.hoisted(() => ({
  addFilesWithLimitMock: vi.fn(async () => true),
  attachmentStateRef: {
    current: {
      message: { attachments: [] as Array<{ type: string; name: string }> },
      attachment: { type: "image", source: "message", content: [{ type: "image", image: "data:image/png;base64,abc123" }] },
    },
  },
}));

vi.mock("@/components/useComposerAttachmentLimit", () => ({
  useComposerAttachmentLimit: () => ({
    addFilesWithLimit: addFilesWithLimitMock,
    handlePaste: vi.fn(),
    currentImageCount: 0,
  }),
}));

vi.mock("@assistant-ui/react", () => ({
  AttachmentPrimitive: {
    Root: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    Name: () => <span>name</span>,
    Remove: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
  },
  ComposerPrimitive: {
    Attachments: ({ children }: { children: () => React.ReactNode }) => <div>{children()}</div>,
    AddAttachment: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
  MessagePrimitive: {
    Attachments: ({ children }: { children: () => React.ReactNode }) => (
      <>
        {attachmentStateRef.current.message.attachments.map((attachment, index) => (
          <div key={`${attachment.name}-${index}`}>{children()}</div>
        ))}
      </>
    ),
  },
  useAuiState: vi.fn((selector: (state: any) => unknown) => selector(attachmentStateRef.current)),
  useAui: () => ({ attachment: { source: attachmentStateRef.current.attachment.source } }),
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/ui/dialog", () => {
  const React = require("react");

  return {
    Dialog: ({ children }: { children: React.ReactNode }) => {
      const [open, setOpen] = React.useState(false);
      return <div data-open={open}>{React.Children.map(children, (child: any) => React.isValidElement(child) ? React.cloneElement(child, { __dialogOpen: open, __setDialogOpen: setOpen }) : child)}</div>;
    },
    DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogContent: ({ children, __dialogOpen }: any) => (__dialogOpen ? <div>{children}</div> : null),
    DialogTrigger: ({ children, __setDialogOpen }: any) => <button onClick={() => __setDialogOpen?.(true)}>{children}</button>,
  };
});

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AvatarImage: () => <div />,
  AvatarFallback: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/tooltip-icon-button", () => ({
  TooltipIconButton: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

import { ComposerAddAttachment, UserMessageAttachments } from "@/components/attachment";

describe("ComposerAddAttachment", () => {
  it("routes selected files through the shared attachment limit hook", async () => {
    render(<ComposerAddAttachment />);

    const input = screen.getByLabelText("Add Attachment", { selector: "input" }) as HTMLInputElement;
    const file = new File(["image"], "picked.png", { type: "image/png" });

    fireEvent.change(input, { target: { files: [file] } });

    expect(addFilesWithLimitMock).toHaveBeenCalledWith([file]);
  });

  it("renders a single-column grid for one user image attachment", () => {
    attachmentStateRef.current = {
      message: {
        attachments: [{ type: "image", name: "one.png" }],
      },
      attachment: {
        type: "image",
        source: "message",
        content: [{ type: "image", image: "data:image/png;base64,abc123" }],
      },
    };

    render(<UserMessageAttachments />);

    const container = document.querySelector(".aui-user-message-attachments-end");
    expect(container).toHaveAttribute("data-attachment-count", "1");
    expect(container?.className).toContain("grid-cols-1");
  });

  it("opens image preview when a user attachment thumbnail is clicked", () => {
    attachmentStateRef.current = {
      message: {
        attachments: [{ type: "image", name: "preview.png" }],
      },
      attachment: {
        type: "image",
        source: "message",
        content: [{ type: "image", image: "data:image/png;base64,abc123" }],
      },
    };

    render(<UserMessageAttachments />);

    fireEvent.click(screen.getByLabelText("Image attachment"));

    expect(screen.getByText("Image Attachment Preview")).toBeInTheDocument();
  });

  it("renders a two-column grid for up to four user image attachments", () => {
    attachmentStateRef.current = {
      message: {
        attachments: [
          { type: "image", name: "one.png" },
          { type: "image", name: "two.png" },
          { type: "image", name: "three.png" },
          { type: "image", name: "four.png" },
        ],
      },
      attachment: {
        type: "image",
        source: "message",
        content: [{ type: "image", image: "data:image/png;base64,abc123" }],
      },
    };

    render(<UserMessageAttachments />);

    const container = document.querySelector(".aui-user-message-attachments-end");
    expect(container).toHaveAttribute("data-attachment-count", "4");
    expect(container?.className).toContain("grid-cols-2");
    expect(screen.getAllByLabelText("Image attachment")).toHaveLength(4);
  });
});
