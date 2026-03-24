# Fix Runtime Reload & Stream — Proposal

## Why

用户在使用聊天功能时遇到两个运行时错误：
1. 点击 assistant 消息的 Refresh 按钮报错 `Runtime does not support reloading messages`，因为 `useExternalStoreRuntime` 未提供 `onReload` 回调
2. 后端调用 OpenAI API 时报错 `AsyncCompletions.stream() got an unexpected keyword argument 'stream'`，因为 `.stream()` 辅助方法与 `stream=True` 参数冲突

## What Changes

### BUG-004: 前端 Runtime reload 支持
- 在 `ChatRuntimeProvider.tsx` 的 `useExternalStoreRuntime` 配置中添加 `onReload` 回调
- `onReload` 逻辑：移除当前 assistant 消息，重新发送该消息对应的用户消息到后端

### BUG-005: 后端 OpenAI stream 参数修复
- 修改 `llm_service.py`：将 `client.chat.completions.stream(model=..., messages=..., stream=True)` 改为 `client.chat.completions.create(model=..., messages=..., stream=True)`
- `.stream()` 是 OpenAI SDK 的高级辅助方法，不接受 `stream` 参数；`.create(stream=True)` 是标准流式调用方式

## Capabilities

### New Capabilities
<!-- 无新能力 -->

### Modified Capabilities
<!-- 无现有 spec 变更，仅 bug 修复 -->

## Impact

### 前端
- **修改文件**: `frontend/components/ChatRuntimeProvider.tsx`（添加 `onReload` 回调）

### 后端
- **修改文件**: `backend/services/llm_service.py`（修复 OpenAI API 调用参数）

## Additional Scope: 2026-03-25 Runtime Regressions

### Why

在上一轮图片消息体验修复后，又暴露了两个新的运行时问题：

1. 用户消息操作栏展示了 `Edit` 按钮，但 runtime 并未实现 `onEdit`，点击直接抛出 `Runtime does not support editing.`。
2. 模型在流式阶段失败时，前端统一只收到 `服务暂时不可用，请稍后重试`，用户无法判断是上传链路问题，还是当前模型本身不可用。

### What Changes

- 对用户消息 `Edit` 动作增加 runtime 能力门禁，仅在底层支持编辑时才展示按钮。
- 调整 `/api/chat` 的流式异常提示，返回带模型名的可操作错误文案，明确提示用户切换模型或稍后重试。
- 为上述两个回归补充前后端自动化测试。

### Impact

- **前端**: `frontend/components/thread.tsx`, `frontend/components/thread.test.tsx`
- **后端**: `backend/routers/chat.py`, `backend/tests/test_chat_image_only.py`
- **文档**: `AGENTS.md`

## Additional Scope: 2026-03-25 Image-Only Hidden Prompt

### Why

用户进一步缩小了问题范围：`Grok 4.2` 在“图片 + 文本”场景可正常工作，但“纯图片”场景会失败。现有链路会把纯图片消息映射为“空文本 + 图片”，而上游模型对这类输入更稳定的要求是“图片 + 最小文本提示”。

### What Changes

- 对“有图片且正文为空”的用户消息，在进入模型上下文时隐式补充最小文本提示 `识别图片`
- 该文本仅用于模型侧多模态输入，不写回用户可见消息正文，不改变前端纯图片消息展示
- 为该行为补充后端回归测试，锁定 helper 与 chat 路由上下文构建结果

### Impact

- **后端**: `backend/routers/chat.py`, `backend/tests/test_chat_image_only.py`
- **无前端 UI 变更**
