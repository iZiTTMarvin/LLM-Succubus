# Proposal: 修复思考块实时解析、持久化、指示器隔离

## 三个 Bug

### Bug 1：思考块出现晚于正文
模型通过 `<think>` 标签输出思考内容（非 `reasoning_content` 字段），后端统一作为 `type:"text"` 发送。前端 `onChunk` 直接累积到 `visibleContent`，仅在流结束后才做 fallback 解析。导致正文先出现，思考块最后才渲染。

**修复**：在 `onChunk` 中接入已有的 `StreamThinkingParser`，实时分流 thinking/visible 内容。

### Bug 2：刷新后思考块消失
`fetchMessages` 从 DB 加载消息时直接 `set({ messages })`，未解析 `<think>` 标签。`thinkingContent` 始终为 undefined，ThinkingBlock 不渲染。

**修复**：`fetchMessages` 加载后对 assistant 消息执行 `parseThinkingFromText`，填充 `thinkingContent` 并清理 `content`。

### Bug 3：旧消息出现加载指示符
`TypingIndicator` 和 `LoadingOrb` 使用线程级 `s.thread.isRunning`，新消息流式时所有旧消息也显示。

**修复**：改为仅在最后一条消息且正在流式时显示。

## 影响范围

| 文件 | Bug |
|------|-----|
| `frontend/components/ChatRuntimeProvider.tsx` | Bug 1 |
| `frontend/stores/chatStore.ts` | Bug 2 |
| `frontend/components/thread.tsx` | Bug 3 |

## 非目标
- 不改动后端
- 不改动 `parseThinking.ts`（已有 StreamThinkingParser，直接复用）
- 不改动 `api.ts`
