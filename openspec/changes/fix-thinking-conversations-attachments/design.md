# Fix Thinking Block, Conversations & Attachments — Design

## Context

三个独立但相关的问题，影响聊天核心体验。当前状态：
- `chat.py` 无条件发送 `[THINKING_START]`/`[THINKING_END]`，所有模型都会闪现思考块
- `chat.py` 只保存 user 消息，assistant 回复未持久化，切换对话后丢失
- 对话标题固定为"新对话"，无智能摘要
- 附件 Ctrl+V 和拖拽不工作，无文件类型限制

## Goals / Non-Goals

**Goals:**
- 用加载态圆球替代假思考块，保留 ThinkingBlock 组件代码供未来真思考模型使用
- assistant 完整回复持久化到数据库
- 对话标题基于首条 user 消息自动生成
- 附件支持 Ctrl+V 粘贴、拖拽上传，限制为 image/* + .md + .txt

**Non-Goals:**
- 不做真正的思考模型协议（如 DeepSeek R1 extended thinking），仅预留接口
- 不做对话标题 AI 总结（仅截取前 20 字）

## Decisions

### D-001: 加载态替代思考块
- **方案**: 新建 `LoadingOrb` 组件（8px 呼吸脉冲圆球），在 `isStreaming && content === ""` 时显示
- **思考块处置**: 保留 `ThinkingBlock.tsx` 文件不删除，仅从 `thread.tsx` 移除渲染，未来接入真思考模型时重新启用
- **后端**: 移除 `chat.py` 中的 `[THINKING_START]`/`[THINKING_END]` 假标记
- **前端状态**: 清理 `chatStore` 中的 `isThinking`/`thinkingStartTime`/`setIsThinking`

### D-002: Assistant 消息持久化
- **方案**: 在 `chat.py` 的 `generate()` async generator 内部累积完整回复文本，SSE 流结束后执行 `INSERT INTO messages`
- **关键**: `db` 连接在 generator 内仍然可用（FastAPI Depends 在 response body 完全发送后才关闭依赖资源）
- **SSE 数据格式**: 每个 chunk 是 `data: {text}\n\n`，需要从中提取纯文本（去掉 `data: ` 前缀和 `\n\n` 后缀）

### D-003: 对话标题智能更新
- **方案**: 在 `chat.py` 流结束后，检查对话标题是否为"新对话"，如果是则用 user 消息内容前 20 字更新
- **前端**: 流完成后调用 `store.fetchConversations()` 刷新侧边栏

### D-004: 附件类型限制
- **方案**: 在 `useExternalStoreRuntime` 中配置 `adapters.attachments.accept`
- assistant-ui 会自动将此配置应用到 Ctrl+V 粘贴、拖拽、文件选择器

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| generator 内 db.execute 可能在连接关闭后执行 | FastAPI Depends 保证 generator 完成后才关闭依赖 |
| fetchConversations 在流结束后请求可能略有延迟 | 用户感知不明显，可接受 |
| adapters.attachments 配置可能与 assistant-ui 版本相关 | 查阅 v0.12 文档确认 API |
