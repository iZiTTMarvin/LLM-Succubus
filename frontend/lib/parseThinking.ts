/**
 * parseThinking — 从 LLM 响应中分离 <think>...</think> 思考块
 *
 * 设计要求：
 *   1. 支持完整文本的一次性解析（历史消息、DB 加载）
 *   2. 支持流式 chunk 的增量解析（SSE 实时流）
 *   3. 容错：处理未闭合标签、多个思考块、嵌套标签
 *   4. 适配多种模型输出格式（DeepSeek R1、QwQ、Qwen 等）
 */

// ─── 一次性解析（用于历史消息 / DB 加载） ─────────────────────────

export interface ParsedThinking {
  /** 思考内容（多段合并，去除标签） */
  thinkingContent: string;
  /** 正式回答内容（去除思考块后的文本） */
  visibleContent: string;
}

/**
 * 从完整文本中提取所有 <think>...</think> 块
 * 支持多段思考块、标签大小写不敏感、未闭合标签容错
 */
export function parseThinkingFromText(text: string): ParsedThinking {
  if (!text) {
    return { thinkingContent: "", visibleContent: "" };
  }

  const thinkingParts: string[] = [];
  let visibleContent = text;

  // 匹配所有 <think>...</think> 块（支持大小写、跨行、非贪婪）
  const thinkRegex = /<think>([\s\S]*?)<\/think>/gi;
  let match: RegExpExecArray | null;

  while ((match = thinkRegex.exec(text)) !== null) {
    thinkingParts.push(match[1].trim());
  }

  // 从可见内容中移除所有思考块
  visibleContent = text.replace(thinkRegex, "").trim();

  // 容错：处理只有 <think> 开头但没有 </think> 的情况
  // 这通常意味着整段都是思考内容（流被中断或模型未闭合）
  if (thinkingParts.length === 0) {
    const unClosedMatch = text.match(/^<think>([\s\S]*)$/i);
    if (unClosedMatch) {
      return {
        thinkingContent: unClosedMatch[1].trim(),
        visibleContent: "",
      };
    }
  }

  return {
    thinkingContent: thinkingParts.join("\n\n"),
    visibleContent,
  };
}

// ─── 流式增量解析器（用于 SSE 实时流） ────────────────────────────

/**
 * 流式思考块解析器（状态机模式）
 *
 * 解决核心难题：SSE chunk 可能在标签中间断开
 * 例如收到 "<thi" 和 "nk>" 两个 chunk
 *
 * 状态转移：
 *   NORMAL → 检测到 <think>  → THINKING
 *   THINKING → 检测到 </think> → NORMAL
 */
export class StreamThinkingParser {
  /** 当前是否在 <think> 块内 */
  private inThinkBlock = false;
  /** 缓冲区：暂存可能是标签一部分的字符 */
  private buffer = "";
  /** 累积的思考内容 */
  private thinkingContent = "";
  /** 累积的可见内容 */
  private visibleContent = "";

  /** 开标签 */
  private static readonly OPEN_TAG = "<think>";
  /** 闭标签 */
  private static readonly CLOSE_TAG = "</think>";

  /**
   * 处理一个新 chunk，返回本次应追加到可见区域的文本
   */
  processChunk(chunk: string): { visibleDelta: string; thinkingDelta: string } {
    let visibleDelta = "";
    let thinkingDelta = "";

    // 将新 chunk 追加到缓冲区统一处理
    this.buffer += chunk;

    while (this.buffer.length > 0) {
      if (this.inThinkBlock) {
        // 在思考块内，寻找 </think>
        const closeIdx = this.buffer.toLowerCase().indexOf("</think>");
        if (closeIdx !== -1) {
          // 找到闭合标签
          const thinking = this.buffer.slice(0, closeIdx);
          thinkingDelta += thinking;
          this.thinkingContent += thinking;
          this.buffer = this.buffer.slice(closeIdx + StreamThinkingParser.CLOSE_TAG.length);
          this.inThinkBlock = false;
        } else {
          // 没有找到闭合标签，但可能标签被截断在末尾
          // 保留可能是标签开头的部分（最多保留 "</think>".length - 1 = 7 个字符）
          const safeLen = Math.max(0, this.buffer.length - (StreamThinkingParser.CLOSE_TAG.length - 1));
          if (safeLen > 0) {
            const thinking = this.buffer.slice(0, safeLen);
            thinkingDelta += thinking;
            this.thinkingContent += thinking;
            this.buffer = this.buffer.slice(safeLen);
          }
          break; // 等待更多数据
        }
      } else {
        // 在正常内容中，寻找 <think>
        const openIdx = this.buffer.toLowerCase().indexOf("<think>");
        if (openIdx !== -1) {
          // 找到开标签，之前的内容是可见内容
          const visible = this.buffer.slice(0, openIdx);
          visibleDelta += visible;
          this.visibleContent += visible;
          this.buffer = this.buffer.slice(openIdx + StreamThinkingParser.OPEN_TAG.length);
          this.inThinkBlock = true;
        } else {
          // 没有找到开标签，但可能标签被截断在末尾
          const safeLen = Math.max(0, this.buffer.length - (StreamThinkingParser.OPEN_TAG.length - 1));
          if (safeLen > 0) {
            const visible = this.buffer.slice(0, safeLen);
            visibleDelta += visible;
            this.visibleContent += visible;
            this.buffer = this.buffer.slice(safeLen);
          }
          break; // 等待更多数据
        }
      }
    }

    return { visibleDelta, thinkingDelta };
  }

  /**
   * 流结束时调用，刷出缓冲区中剩余内容
   */
  flush(): { visibleDelta: string; thinkingDelta: string } {
    let visibleDelta = "";
    let thinkingDelta = "";

    if (this.buffer.length > 0) {
      if (this.inThinkBlock) {
        // 未闭合的思考块，剩余内容归入思考
        thinkingDelta = this.buffer;
        this.thinkingContent += this.buffer;
      } else {
        // 正常内容
        visibleDelta = this.buffer;
        this.visibleContent += this.buffer;
      }
      this.buffer = "";
    }

    return { visibleDelta, thinkingDelta };
  }

  /** 获取当前是否在思考块内 */
  get isThinking(): boolean {
    return this.inThinkBlock;
  }

  /** 获取累积的思考内容 */
  getThinkingContent(): string {
    return this.thinkingContent;
  }

  /** 获取累积的可见内容 */
  getVisibleContent(): string {
    return this.visibleContent;
  }

  /** 重置解析器状态 */
  reset(): void {
    this.inThinkBlock = false;
    this.buffer = "";
    this.thinkingContent = "";
    this.visibleContent = "";
  }
}
