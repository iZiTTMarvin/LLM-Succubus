## Why

后端 `llm_service.py` 只提取 `delta.content` 字段并以纯文本 SSE 发送给前端。对于 DeepSeek R1、Grok 等推理模型，思考内容通过 `delta.reasoning_content` 字段返回，但后端完全忽略了该字段。前端的 `<think>` 标签解析器永远收不到标签，因为后端已经丢弃了结构化信息。

当前现象：所有 LLM 输出（包括思考和正文）全部粘连在 `thinkingContent` 变量中，`content` 始终为空。根本原因是数据在后端就已经丢失了字段区分。

## What Changes

- **后端 SSE 协议升级**：`llm_service.py` 改为发送 JSON 格式的 SSE 事件，包含 `type` 字段区分 `thinking` 和 `content`，同时提取 `reasoning_content` 字段
- **前端 `api.ts` 重构**：解析 JSON SSE 事件，通过双回调 `onChunk` / `onThinkingChunk` 分发数据
- **前端 `parseThinking.ts` 重构**：保留标签级解析作为 fallback（针对不使用 `reasoning_content` 但在正文中输出 `<think>` 标签的模型），增加缓冲区防截断机制
- **前端 `ChatRuntimeProvider.tsx` 简化**：移除当前错误的解析逻辑，改为直接消费双轨回调
- **移除调试日志**：清理 `thread.tsx` 和 `ChatRuntimeProvider.tsx` 中的临时 console.log

## Capabilities

### New Capabilities
- `dual-track-streaming`: 双轨兼容流式解析 — 字段级分离（`reasoning_content` vs `content`）+ 标签级分离（`<think>` 标签 fallback）+ 缓冲区防截断

### Modified Capabilities
- `chat-streaming`: SSE 协议从纯文本升级为 JSON 格式，前后端接口变更

## Impact

- **后端**：`backend/services/llm_service.py`、`backend/routers/chat.py` — SSE 事件格式变更
- **前端**：`frontend/services/api.ts`、`frontend/lib/parseThinking.ts`、`frontend/components/ChatRuntimeProvider.tsx`、`frontend/components/thread.tsx` — 流式解析逻辑重构
- **兼容性**：纯文本 SSE 升级为 JSON SSE，前后端必须同步部署
