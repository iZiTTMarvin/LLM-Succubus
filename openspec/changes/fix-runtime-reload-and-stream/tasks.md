# Fix Runtime Reload & Stream — Tasks

## 1. 后端修复：OpenAI stream 参数（BUG-005）

- [x] 1.1 修改 `backend/services/llm_service.py`：将 `client.chat.completions.stream(... stream=True)` 改为 `client.chat.completions.create(... stream=True)`，使用标准 async for 迭代

## 2. 前端修复：Runtime reload 支持（BUG-004）

- [x] 2.1 在 `frontend/components/ChatRuntimeProvider.tsx` 中添加 `onReload` 回调：找到最后一条 user 消息，移除对应的 assistant 消息，重新发送请求
- [x] 2.2 将 `onReload` 传入 `useExternalStoreRuntime` 配置

## 3. 文档

- [x] 3.1 更新 `AGENTS.md`：记录 BUG-004、BUG-005 及修复
