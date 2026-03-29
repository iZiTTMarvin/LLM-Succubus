import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function isRemoteHttpUrl(input: string): boolean {
  return /^https?:\/\//i.test(input)
}

export function getImageMimeTypeFromName(name: string | undefined): string {
  if (!name) {
    return "image/png"
  }

  const lowerName = name.toLowerCase()
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
    return "image/jpeg"
  }
  if (lowerName.endsWith(".gif")) {
    return "image/gif"
  }
  if (lowerName.endsWith(".webp")) {
    return "image/webp"
  }

  return "image/png"
}

export function getImageDataBase64FromSource(input: string): string | null {
  const match = input.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/)
  return match?.[1] || null
}

export function getImageDataBase64FromAttachmentContent(
  content: Array<{ type?: string; image?: string }> | undefined,
): string | null {
  const imagePart = content?.find((part) => part?.type === "image")
  const imageSource = imagePart?.image
  if (typeof imageSource !== "string") {
    return null
  }
  return getImageDataBase64FromSource(imageSource)
}

export function extractSseFrames(buffer: string): { frames: string[]; remainder: string } {
  const normalized = buffer.replace(/\r\n/g, "\n")
  const segments = normalized.split("\n\n")

  if (segments.length === 1) {
    return {
      frames: [],
      remainder: normalized,
    }
  }

  const remainder = segments.pop() ?? ""
  const frames = segments.filter(Boolean)

  return {
    frames,
    remainder,
  }
}

type ParsedSseFrame =
  | { kind: "done" }
  | { kind: "error"; message: string }
  | { kind: "event"; eventType: "thinking" | "text"; text: string }
  | { kind: "ignore" }

export function parseSseFrameData(frame: string): ParsedSseFrame {
  if (!frame.startsWith("data: ")) {
    return { kind: "ignore" }
  }

  const data = frame.slice(6)

  if (data === "[DONE]") {
    return { kind: "done" }
  }

  if (data.startsWith("[ERROR]")) {
    return { kind: "error", message: data.slice(7).trim() }
  }

  try {
    const event = JSON.parse(data) as { type?: string; text?: string }
    if (event.type === "thinking" && typeof event.text === "string") {
      return { kind: "event", eventType: "thinking", text: event.text }
    }
    if (typeof event.text === "string") {
      return { kind: "event", eventType: "text", text: event.text }
    }
  } catch {
    // 保留对旧纯文本协议的兼容，仅在完整帧解析失败时回退
  }

  return { kind: "event", eventType: "text", text: data }
}
