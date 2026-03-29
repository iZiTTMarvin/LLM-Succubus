"use client";

import { useCallback } from "react";
import { useAui, useAuiState } from "@assistant-ui/react";
import { toast } from "sonner";
import { checkImageAttachmentLimit, normalizeImageFile, normalizeTextFile } from "@/lib/composerAttachmentLimit";

const IMAGE_LIMIT_ERROR_MESSAGE = "最多只能上传 4 张图片，请减少后重试";
const IMAGE_LIMIT_ERROR_DURATION = 5000;
const UNSUPPORTED_FILE_ERROR_MESSAGE = "暂仅支持上传图片文件（png/jpg/jpeg/gif/webp）或文本文件（json/md/py）";
const UNSUPPORTED_FILE_ERROR_DURATION = 5000;
const ADD_ATTACHMENT_ERROR_DURATION = 5000;
const NO_MATCHING_ADAPTER_ERROR_MESSAGE =
  "添加附件失败：暂不支持该文件类型，请选择图片（png/jpg/jpeg/gif/webp）或文本文件（json/md/py）";
const GENERIC_ADD_ATTACHMENT_ERROR_MESSAGE = "添加附件失败，请重试";

function getAddAttachmentErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (/no matching adapter found for file/i.test(error.message)) {
      return NO_MATCHING_ADAPTER_ERROR_MESSAGE;
    }

    const message = error.message.trim();
    if (message) {
      return `添加附件失败：${message}`;
    }
  }

  return GENERIC_ADD_ATTACHMENT_ERROR_MESSAGE;
}

export function useComposerAttachmentLimit() {
  const aui = useAui();
  const currentImageCount = useAuiState(
    (s) => s.composer.attachments.filter((attachment) => attachment.type === "image").length,
  );

  const addFilesWithLimit = useCallback(
    async (files: Iterable<File>) => {
      const fileList = Array.from(files);

      const acceptedFiles: File[] = [];
      const acceptedImageFiles: File[] = [];
      let rejectedCount = 0;

      for (const file of fileList) {
        const normalized = normalizeImageFile(file);
        if (normalized) {
          acceptedFiles.push(normalized);
          acceptedImageFiles.push(normalized);
          continue;
        }

        const normalizedText = normalizeTextFile(file);
        if (normalizedText) {
          acceptedFiles.push(normalizedText);
          continue;
        }

        rejectedCount += 1;
      }

      if (rejectedCount > 0) {
        toast.error(UNSUPPORTED_FILE_ERROR_MESSAGE, {
          duration: UNSUPPORTED_FILE_ERROR_DURATION,
        });
      }

      if (acceptedFiles.length === 0) {
        return false;
      }

      const limitCheck = checkImageAttachmentLimit({
        currentImageCount,
        incomingFiles: acceptedImageFiles,
      });

      if (!limitCheck.accepted) {
        toast.error(IMAGE_LIMIT_ERROR_MESSAGE, {
          duration: IMAGE_LIMIT_ERROR_DURATION,
        });
        return false;
      }

      for (const file of acceptedFiles) {
        try {
          await aui.composer().addAttachment(file);
        } catch (error: unknown) {
          toast.error(getAddAttachmentErrorMessage(error), {
            duration: ADD_ATTACHMENT_ERROR_DURATION,
          });
          return false;
        }
      }

      return rejectedCount === 0;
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
