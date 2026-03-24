## Why

当前项目已经可以把图片发送给模型，但用户侧消息区没有稳定展示已发送图片，也不支持纯图片消息发送，导致“模型看到了图片、用户却以为没发成功”的体验断裂。这个问题已经影响多模态能力的可感知性与可信度，必须尽快把图片从“传输层附件”提升为“聊天中的一等消息内容”。

## What Changes

- 修复用户消息在聊天区的附件渲染链路，确保用户发送后的图片会在消息区可见，并支持点击弹窗大图预览。
- 支持纯图片消息发送，不再要求用户必须输入文本才能发送图片。
- 调整图文混发消息的展示结构，采用“图片在上、文字在下”的统一布局。
- 为多图消息增加缩略图网格展示，并将单次上传图片数量限制为最多 4 张。
- 当用户一次选择超过 4 张图片时，整批拒绝新增图片，并显示 5 秒后自动消失的全局红色 Toast 提示。
- 保证图片消息在新发送、刷新页面、切换会话返回后的显示结果完全一致。
- 当新对话的首条消息为纯图片时，使用固定标题而不是继续保留“新对话”。

## Capabilities

### New Capabilities
- `image-message-experience`: 定义用户图片消息的发送、展示、预览、多图限制与历史一致性体验

### Modified Capabilities
- `chat-runtime`: 扩展现有聊天运行时规范，使用户消息附件在 runtime 转换、纯图片发送、历史恢复与标题生成上满足新的行为要求

## Impact

- Frontend: `frontend/components/ChatRuntimeProvider.tsx`, `frontend/components/thread.tsx`, `frontend/components/attachment.tsx`, `frontend/services/api.ts`, `frontend/stores/chatStore.ts`
- Backend: `backend/routers/chat.py`, `backend/routers/conversations.py`（若需补强历史消息与标题行为）
- UX / state behavior: 消息渲染、附件预览、对话标题生成、上传数量限制与错误提示
