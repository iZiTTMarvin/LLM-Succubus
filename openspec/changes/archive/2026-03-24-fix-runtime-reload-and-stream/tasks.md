# Fix Runtime Reload & Stream — Tasks

## 1. 后端修复：OpenAI stream 参数（BUG-005）

- [x] 1.1 修改 `backend/services/llm_service.py`：将 `client.chat.completions.stream(... stream=True)` 改为 `client.chat.completions.create(... stream=True)`，使用标准 async for 迭代

## 2. 前端修复：Runtime reload 支持（BUG-004）

- [x] 2.1 在 `frontend/components/ChatRuntimeProvider.tsx` 中添加 `onReload` 回调：找到最后一条 user 消息，移除对应的 assistant 消息，重新发送请求
- [x] 2.2 将 `onReload` 传入 `useExternalStoreRuntime` 配置

## 3. 文档

- [x] 3.1 更新 `AGENTS.md`：记录 BUG-004、BUG-005 及修复

## 4. 2026-03-25 前端回归：未实现的编辑能力不得暴露

- [x] 4.1 在 `frontend/components/thread.test.tsx` 中新增回归测试：当 `thread.capabilities.edit === false` 时，不渲染用户消息 `Edit` 按钮
- [x] 4.2 修改 `frontend/components/thread.tsx`，仅在 runtime 支持编辑时渲染 `ActionBarPrimitive.Edit`

## 5. 2026-03-25 后端回归：流式失败提示必须可定位模型

- [x] 5.1 在 `backend/tests/test_chat_image_only.py` 中新增回归测试：当 `llm_service.stream_chat()` 抛异常时，SSE 错误事件包含模型名
- [x] 5.2 修改 `backend/routers/chat.py` 的异常分支，返回 `模型 {name} 当前不可用，请稍后重试或切换其他模型`

## 6. 文档

- [x] 6.1 更新 `AGENTS.md`，记录本次 runtime 动作门禁与模型失败提示收口

## 7. 2026-03-25 纯图片消息隐式提示词

- [x] 7.1 在 `backend/tests/test_chat_image_only.py` 中新增/调整回归测试：纯图片消息映射到模型上下文时首个 text block 为 `识别图片`
- [x] 7.2 在 `backend/tests/test_chat_image_only.py` 中新增回归测试：`chat()` 调用 `llm_service.stream_chat()` 时，纯图片消息上下文包含隐式提示词
- [x] 7.3 修改 `backend/routers/chat.py`，仅在“图片存在且正文为空”时为模型侧多模态输入补 `识别图片`
