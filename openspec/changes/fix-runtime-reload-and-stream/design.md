# Fix Runtime Reload & Stream — Design

## Context

两个独立的运行时 bug，均在用户正常使用聊天功能时触发。

## Goals / Non-Goals

**Goals:**
- 修复 Refresh 按钮点击时的 `Runtime does not support reloading messages` 错误
- 修复后端 OpenAI API 调用时的 `stream` 参数冲突错误

**Non-Goals:**
- 不修改 Anthropic 的流式调用（该路径无 bug）

## Decisions

### D-001: onReload 实现策略
- **方案**: 在 `useExternalStoreRuntime` 中添加 `onReload` 回调。回调逻辑为：找到触发 reload 的 assistant 消息的前一条 user 消息，移除该 assistant 消息，然后用相同内容重新调用 `streamChat`
- **替代方案**: 隐藏 Refresh 按钮 → 拒绝，用户体验差
- **关键**: `onReload` 接收 `parentId` 参数（要重新生成的 assistant 消息的父消息 ID），据此定位用户消息

### D-002: OpenAI stream 修复
- **方案**: 将 `client.chat.completions.stream(model=..., messages=..., stream=True)` 改为 `client.chat.completions.create(model=..., messages=..., stream=True)`
- **原因**: OpenAI SDK v1.x 中 `.stream()` 是辅助上下文管理器方法，内部已经设置 `stream=True`，不接受外部传入。标准方式是 `.create(stream=True)` 返回 `AsyncStream`

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| onReload 中 parentId 定位逻辑可能与 assistant-ui 版本相关 | 使用消息数组索引回退方案 |
