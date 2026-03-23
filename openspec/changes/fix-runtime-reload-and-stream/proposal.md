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
