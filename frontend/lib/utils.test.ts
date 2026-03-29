import { describe, expect, it } from "vitest";

import { getImageMimeTypeFromName } from "@/lib/utils";

describe("getImageMimeTypeFromName", () => {
  it("returns jpeg mime type for jpg and jpeg files", () => {
    expect(getImageMimeTypeFromName("photo.jpg")).toBe("image/jpeg");
    expect(getImageMimeTypeFromName("photo.jpeg")).toBe("image/jpeg");
  });

  it("returns gif and webp mime types for matching extensions", () => {
    expect(getImageMimeTypeFromName("animation.gif")).toBe("image/gif");
    expect(getImageMimeTypeFromName("cover.webp")).toBe("image/webp");
  });

  it("falls back to png when extension is unknown or missing", () => {
    expect(getImageMimeTypeFromName("image.png")).toBe("image/png");
    expect(getImageMimeTypeFromName("image.unknown")).toBe("image/png");
    expect(getImageMimeTypeFromName(undefined)).toBe("image/png");
  });
});
