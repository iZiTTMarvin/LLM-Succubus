# Fix Thinking Block, Conversations & Attachments — Proposal

## Why

三个影响产品可用性的问题需要一次性修复：
1. **思考块误触发**：后端无条件发送 `[THINKING_START]`，即使模型没有思考能力也会闪现思考块；缺少类似 ChatGPT 的加载态圆球动画
2. **对话管理缺失**：assistant 回复未持久化到数据库（切换对话后回复丢失）；对话标题始终为"新对话"，无智能摘要
3. **附件功能不完整**：Ctrl+V 粘贴图片不生效、拖拽上传不工作、无文件类型限制（应仅支持图片 + md + txt）

## What Changes

### 思考块 → 加载态圆球
- 移除后端 `chat.py` 中的假 `[THINKING_START]`/`[THINKING_END]` 标记
- 前端新建 `LoadingOrb` 组件替代 `ThinkingBlock`：当 `isStreaming=true` 且 assistant content 为空时显示呼吸圆球
- 清理 chatStore 中的 isThinking 状态

### 对话管理完善
- 后端 `chat.py`：流式结束后将 assistant 完整回复 INSERT 到 messages 表
- 后端 `chat.py`：如果对话标题为"新对话"，用第一条 user 消息前 20 字自动更新
- 前端流式完成后 `fetchConversations()` 刷新侧边栏标题

### 附件类型限制
- 在 `useExternalStoreRuntime` 中配置 `adapters.attachments` 限制文件类型为 `image/*,.md,.txt`

## Capabilities

### New Capabilities
<!-- 无新能力，纯修复 -->

### Modified Capabilities
<!-- 无 spec 级变更 -->

## Impact

### 后端
- **修改**: `backend/routers/chat.py`（移除思考标记、保存 assistant 消息、更新标题）

### 前端
- **新增**: `frontend/components/LoadingOrb.tsx`
- **修改**: `frontend/stores/chatStore.ts`（清理 isThinking 状态）
- **修改**: `frontend/components/ChatRuntimeProvider.tsx`（移除思考回调、添加 fetchConversations、配置附件限制）
- **修改**: `frontend/components/thread.tsx`（替换 ThinkingBlock 为 LoadingOrb）
- **修改**: `frontend/services/api.ts`（清理思考回调）
- **修改**: `frontend/app/globals.css`（新增 loading-orb 动画）
