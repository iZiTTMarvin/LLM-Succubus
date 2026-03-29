import { describe, expect, it } from "vitest";
import { checkImageAttachmentLimit } from "@/lib/composerAttachmentLimit";

describe("checkImageAttachmentLimit", () => {
  it("accepts incoming images when total stays within limit", () => {
    const result = checkImageAttachmentLimit({
      currentImageCount: 2,
      incomingFiles: [
        { type: "image/png" } as File,
        { type: "image/jpeg" } as File,
      ],
    });

    expect(result).toEqual({ accepted: true, nextImageCount: 4 });
  });

  it("rejects the whole batch when incoming images would exceed limit", () => {
    const result = checkImageAttachmentLimit({
      currentImageCount: 3,
      incomingFiles: [
        { type: "image/png" } as File,
        { type: "image/jpeg" } as File,
      ],
    });

    expect(result).toEqual({ accepted: false, nextImageCount: 5 });
  });

  it("ignores non-image files when computing the image cap", () => {
    const result = checkImageAttachmentLimit({
      currentImageCount: 3,
      incomingFiles: [
        { type: "text/plain" } as File,
      ],
    });

    expect(result).toEqual({ accepted: true, nextImageCount: 3 });
  });
});
