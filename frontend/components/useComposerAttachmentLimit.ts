"use client";

import { useCallback } from "react";
import { useAui, useAuiState } from "@assistant-ui/react";
import { toast } from "sonner";
import { checkImageAttachmentLimit } from "@/lib/composerAttachmentLimit";

const IMAGE_LIMIT_ERROR_MESSAGE = "最多只能上传 4 张图片，请减少后重试";
const IMAGE_LIMIT_ERROR_DURATION = 5000;

export function useComposerAttachmentLimit() {
  const aui = useAui();
  const currentImageCount = useAuiState(
    (s) => s.composer.attachments.filter((attachment) => attachment.type === "image").length,
  );

  const addFilesWithLimit = useCallback(
    async (files: Iterable<File>) => {
      const fileList = Array.from(files);
      const limitCheck = checkImageAttachmentLimit({
        currentImageCount,
        incomingFiles: fileList,
      });

      if (!limitCheck.accepted) {
        toast.error(IMAGE_LIMIT_ERROR_MESSAGE, {
          duration: IMAGE_LIMIT_ERROR_DURATION,
        });
        return false;
      }

      for (const file of fileList) {
        await aui.composer().addAttachment(file);
      }

      return true;
    },
    [aui, currentImageCount],
  );

  const handlePaste = useCallback(
    async (event: Pick<ClipboardEvent, "clipboardData" | "preventDefault">) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length === 0) {
        return false;
      }

      event.preventDefault();
      await addFilesWithLimit(files);
      return true;
    },
    [addFilesWithLimit],
  );

  return {
    addFilesWithLimit,
    handlePaste,
    currentImageCount,
  };
}
