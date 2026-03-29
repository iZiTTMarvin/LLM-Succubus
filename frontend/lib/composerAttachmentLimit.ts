export const MAX_IMAGE_ATTACHMENTS = 4;

const IMAGE_MIME_TYPE_BY_EXTENSION: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

const SUPPORTED_IMAGE_MIME_TYPES = new Set<string>([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
]);

function getLowerFileExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf(".");
  if (lastDotIndex < 0) {
    return "";
  }
  return fileName.slice(lastDotIndex).toLowerCase();
}

export function inferImageMimeTypeFromFileName(fileName: string | undefined): string | null {
  if (!fileName) {
    return null;
  }
  const extension = getLowerFileExtension(fileName);
  return IMAGE_MIME_TYPE_BY_EXTENSION[extension] ?? null;
}

export function normalizeImageFile(file: File): File | null {
  if (SUPPORTED_IMAGE_MIME_TYPES.has(file.type)) {
    return file;
  }

  const inferredMimeType = inferImageMimeTypeFromFileName(file.name);
  if (!inferredMimeType) {
    return null;
  }

  // 部分浏览器/系统会返回空 MIME type（甚至是 application/octet-stream），这里基于后缀做一次纠正，
  // 以保证 @assistant-ui/react 的图片 adapter 能正常匹配。
  return new File([file], file.name, {
    type: inferredMimeType,
    lastModified: file.lastModified,
  });
}

export function countImageFiles(files: Iterable<File>): number {
  return Array.from(files).filter((file) => normalizeImageFile(file) !== null).length;
}

export function checkImageAttachmentLimit(input: {
  currentImageCount: number;
  incomingFiles: Iterable<File>;
}): { accepted: boolean; nextImageCount: number } {
  const nextImageCount = input.currentImageCount + countImageFiles(input.incomingFiles);

  return {
    accepted: nextImageCount <= MAX_IMAGE_ATTACHMENTS,
    nextImageCount,
  };
}
