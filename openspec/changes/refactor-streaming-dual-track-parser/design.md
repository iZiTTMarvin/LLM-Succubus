## Context

当前架构：后端 `llm_service.py` 使用 OpenAI SDK 的 `stream=True`，但只提取 `chunk.choices[0].delta.content`，以纯文本 `data: {text}\n\n` 格式发送 SSE。前端 `api.ts` 直接将 `data:` 后的文本传给 `onChunk` 回调，`ChatRuntimeProvider.tsx` 再通过 `StreamThinkingParser`（标签解析器）尝试分离 `<think>` 标签。

问题：DeepSeek R1、Grok 等推理模型将思考内容放在 `delta.reasoning_content` 字段，正文放在 `delta.content` 字段。后端完全忽略了 `reasoning_content`，导致前端只收到正文，标签解析器无标签可解析，所有内容被错误归类。

参考实现：Cherry Studio 采用"双轨兼容"策略 — 优先使用字段级分离，fallback 到标签级分离。

## Goals / Non-Goals

**Goals:**
- 后端 SSE 事件携带结构化 JSON，区分 `thinking` 和 `text` 类型
- 后端提取 `reasoning_content` 字段（字段级分离）
- 前端 `api.ts` 解析 JSON SSE，通过双回调分发
- 前端保留 `<think>` 标签 fallback 解析（标签级分离），用于不支持 `reasoning_content` 但在正文中输出 `<think>` 标签的模型
- 缓冲区机制防止标签截断泄漏

**Non-Goals:**
- 不改变 Anthropic provider 的流式逻辑（已有独立处理）
- 不做模型能力自动检测（由 SSE 事件类型动态决定）
- 不修改数据库 schema 或消息持久化逻辑

## Decisions

### D1: SSE 事件格式 — JSON 结构化

**选择**：`data: {"type":"thinking","text":"..."}\n\n` 和 `data: {"type":"text","text":"..."}\n\n`

**替代方案**：
- A) 保持纯文本 + 前端全靠标签解析 → 无法处理 `reasoning_content` 字段
- B) 使用自定义 SSE event type（`event: thinking`）→ 需要改 EventSource 解析，复杂度高

**理由**：JSON 格式最简单，前后端改动最小，且向后兼容（前端可检测是否为 JSON）。

### D2: 双轨优先级 — 字段级优先，标签级 fallback

**选择**：
1. 后端检测到 `reasoning_content` → 发送 `type: "thinking"` 事件
2. 前端收到 `type: "thinking"` 事件 → 直接追加到 `thinkingContent`，标记 `hasFieldLevelThinking = true`
3. 前端收到 `type: "text"` 事件 → 若 `hasFieldLevelThinking` 为 true，直接追加到 `content`；否则走标签解析器 fallback

**理由**：字段级分离是最可靠的（模型 API 原生支持），标签解析只在必要时启用。

### D3: 标签解析器保留但降级为 fallback

保留 `StreamThinkingParser`，但只在以下条件触发：
- 整个流式过程中没有收到任何 `type: "thinking"` 事件
- 且 `type: "text"` 的内容中检测到 `<think>` 前缀

### D4: 后端 `[DONE]` 和 `[ERROR]` 保持不变

`data: [DONE]\n\n` 和 `data: [ERROR] ...\n\n` 保持纯文本格式，前端先检测这两个特殊标记再尝试 JSON 解析。

## Risks / Trade-offs

- **[Risk] 后端 `reasoning_content` 字段名因模型而异** → 目前 OpenAI SDK 统一为 `reasoning_content`，若有差异在后端 `llm_service.py` 中适配
- **[Risk] 前后端部署不同步** → JSON SSE 格式变更需同步部署；前端增加 fallback：若 `data:` 后内容不是 JSON，按旧纯文本逻辑处理
- **[Risk] 标签截断导致 UI 泄漏** → 缓冲区机制已在 `StreamThinkingParser` 中实现，保留并验证
