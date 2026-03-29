export type UserMessageLayout = "text-only" | "attachments-only" | "attachments-with-text";

export function getUserMessageLayout(input: {
  content: string;
  attachmentCount: number;
}): UserMessageLayout {
  const hasText = input.content.trim().length > 0;
  const hasAttachments = input.attachmentCount > 0;

  if (hasAttachments && hasText) {
    return "attachments-with-text";
  }

  if (hasAttachments) {
    return "attachments-only";
  }

  return "text-only";
}

export function getAttachmentGridClassName(attachmentCount: number): string {
  if (attachmentCount <= 1) {
    return "grid-cols-1";
  }

  return "grid-cols-2";
}
