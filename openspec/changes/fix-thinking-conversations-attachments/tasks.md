# Fix Thinking Block, Conversations & Attachments — Tasks

## 1. 后端：移除假思考标记 + 保存 assistant 消息 + 标题更新

- [x] 1.1 `chat.py`：移除 `[THINKING_START]`/`[THINKING_END]` 假标记，改为直接流式输出
- [x] 1.2 `chat.py`：在 `generate()` 中累积完整回复文本，流结束后 INSERT assistant 消息到 messages 表
- [x] 1.3 `chat.py`：流结束后检查对话标题，如果为"新对话"则用 user 消息前 20 字更新

## 2. 前端：清理思考状态 + 新建 LoadingOrb

- [x] 2.1 `chatStore.ts`：移除 `isThinking`/`thinkingStartTime`/`setIsThinking` 状态
- [x] 2.2 新建 `components/LoadingOrb.tsx`：呼吸脉冲小圆球组件（8px，类似 ChatGPT 加载态）
- [x] 2.3 `globals.css`：新增 `loading-orb` 呼吸动画 keyframes
- [x] 2.4 `thread.tsx`：移除 ThinkingBlock 渲染，替换为 LoadingOrb（isStreaming && content === ""）

## 3. 前端：流式完成后刷新对话 + 清理思考回调

- [x] 3.1 `api.ts`：移除 `StreamChatCallbacks` 中的 `onThinkingStart`/`onThinkingEnd`，简化回调接口
- [x] 3.2 `ChatRuntimeProvider.tsx`：移除 `onThinkingStart`/`onThinkingEnd` 回调，移除 `setIsThinking` 调用
- [x] 3.3 `ChatRuntimeProvider.tsx`：`onNew` 和 `onReload` 流完成后调用 `store.fetchConversations()` 刷新侧边栏

## 4. 前端：附件类型限制

- [x] 4.1 `ChatRuntimeProvider.tsx`：在 `useExternalStoreRuntime` 中添加 `CompositeAttachmentAdapter`（`SimpleImageAttachmentAdapter` + `SimpleTextAttachmentAdapter`）

## 5. 文档

- [x] 5.1 更新 `AGENTS.md`：记录 AD-011（加载态圆球）、AD-012（assistant 持久化）、AD-013（附件限制）
