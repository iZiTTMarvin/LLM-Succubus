import { describe, expect, it } from "vitest";
import { getAttachmentGridClassName, getUserMessageLayout } from "@/lib/userMessageLayout";

describe("getUserMessageLayout", () => {
  it("returns attachments-only for image-only messages", () => {
    expect(getUserMessageLayout({ content: "", attachmentCount: 1 })).toBe("attachments-only");
  });

  it("returns attachments-with-text for image and text messages", () => {
    expect(getUserMessageLayout({ content: "请看这张图", attachmentCount: 1 })).toBe("attachments-with-text");
  });

  it("treats whitespace-only content with attachments as image-only", () => {
    expect(getUserMessageLayout({ content: "   ", attachmentCount: 2 })).toBe("attachments-only");
  });

  it("returns text-only when there are no attachments", () => {
    expect(getUserMessageLayout({ content: "普通文本", attachmentCount: 0 })).toBe("text-only");
  });
});

describe("getAttachmentGridClassName", () => {
  it("uses a single column for one image", () => {
    expect(getAttachmentGridClassName(1)).toContain("grid-cols-1");
  });

  it("uses a two-column grid for multiple images", () => {
    expect(getAttachmentGridClassName(4)).toContain("grid-cols-2");
  });
});
