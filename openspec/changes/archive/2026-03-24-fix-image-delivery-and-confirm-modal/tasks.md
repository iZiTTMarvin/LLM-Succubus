# Fix Image Delivery and Confirm Modal — Tasks

## 1. 聊天链路语义修复（最高优先级）

- [x] 1.1 更新 `design.md` / 实现边界认知：将“重生成历史一致性”和“SSE 分片解析”确认为本次 change 的必要组成部分
- [x] 1.2 在 `frontend/components/ChatRuntimeProvider.tsx` 中调整发送顺序：先归一化附件，再创建会话、插入消息、发起请求
- [x] 1.3 收紧附件输入边界：仅支持 `File`、`data:` URL、已有 `data_b64`；普通远程 URL 明确报错
- [x] 1.4 修复图片 fail-fast：附件转换失败时不创建空会话、不插入本地 user message

## 2. 重生成契约与历史一致性

- [x] 2.1 扩展前后端聊天请求契约，新增 `regenerate_message_id`
- [x] 2.2 在 `ChatRuntimeProvider.onReload` 中传递目标 user message 的 `id`、正文语义和已存附件
- [x] 2.3 在 `backend/routers/chat.py` 中实现重生成分支：校验目标消息属于当前会话且角色为 `user`
- [x] 2.4 在 `backend/routers/chat.py` 中实现尾部分支裁剪：删除目标 user message 之后的全部消息，避免旧 assistant 回复与新回复并存
- [x] 2.5 重生成路径不再插入重复 user message，统一以数据库中既有 user message 为真相来源
- [x] 2.6 历史查询顺序改为稳定顺序（至少覆盖 `created_at + rowid`），保证重生成边界和上下文构建一致

## 3. 图片映射与 provider 边界

- [x] 3.1 保持后端图片大小/格式校验，并确保首次发送与历史回放共用同一套多模态映射函数
- [x] 3.2 在 `chat.py` 中将 user message 的 `content + attachments` 稳定映射为 OpenAI-compatible content array
- [x] 3.3 对不支持图片输入的模型返回明确 4xx 错误，不做静默忽略
- [x] 3.4 在 `backend/services/llm_service.py` 中修复 client cache key，将 `api_url` 纳入缓存键，避免多自定义源串用 client
- [x] 3.5 维持 Anthropic 图片输入为明确不支持状态，不在本次 change 中扩展 provider 适配
- [x] 3.6 扩展视觉能力自动判定规则，至少覆盖 `grok-4` 等已知视觉模型命名
- [x] 3.7 为模型配置增加 `supports_vision` 人工覆盖字段，并接入管理后台 CRUD

## 4. SSE 协议健壮性

- [x] 4.1 在 `frontend/services/api.ts` 中引入 `pendingBuffer`，按完整 `\n\n` 事件帧解析 SSE
- [x] 4.2 使用 `TextDecoder` 的流式解码能力，避免中文或 JSON 在 chunk 边界被截断
- [x] 4.3 只有在拿到完整事件帧后才尝试 JSON 解析，禁止把半截协议碎片回退为正文
- [x] 4.4 保持新协议 `{"type":"thinking"|"text","text":"..."}` 与旧纯文本协议的兼容，但兼容逻辑只针对完整帧生效

## 5. ConfirmModal 与删除失败态收口

- [x] 5.1 保持 `frontend/components/ui/confirm-modal.tsx` 的异步确认模式：loading 期间禁用关闭、ESC、遮罩点击和重复确认
- [x] 5.2 修复 `frontend/stores/chatStore.ts` 的 `deleteConversation`：非 2xx 响应必须抛错，不能只静默 toast
- [x] 5.3 调整 `frontend/components/layout/Sidebar.tsx`：仅在删除成功后关闭弹窗并清理 `pendingDeleteConversationId`
- [x] 5.4 删除当前会话成功后继续维持“清空当前会话”的既有收敛逻辑
- [x] 5.5 删除失败时保留弹窗和待删上下文，让用户可重试或取消

## 6. 验证与回归

> 当前验证备注：
> - 6.1 已由用户手工验证通过：`Grok 4.2 / grok-4.20-beta` 当前可以识别上传图片。
> - 6.2 已完成专项验证：在带图消息上执行重生成后，用户消息未重复写入，附件仍保留在原 user message 上。该专项验证聚焦链路不变量，独立于上游模型本次是否成功返回正文。
> - 6.6 已执行前端 `lint` / `build` 与后端基础联通校验；`lint` 仍被仓库既有问题阻塞，但本次 change 未新增新的静态错误，`build` 已在最新代码上通过。

- [x] 6.1 手工验证：粘贴图片后发送，视觉模型能收到图片并返回结果
- [x] 6.2 手工验证：对带图片的 user message 执行重新生成，不会丢附件、不会重复插入 user message
- [x] 6.3 手工验证：非视觉模型发送图片时，前端收到明确错误提示
- [x] 6.4 手工验证：删除弹窗在浅色/深色模式下视觉、层级和交互正确
- [x] 6.5 手工验证：删除失败时弹窗不关闭，连续点击确认不会触发重复请求
- [x] 6.6 运行前端 `lint` / `build` 与后端基础校验，记录当前阻塞项；本次 change 至少不能新增新的静态错误
- [x] 6.7 完成实现后回写本文件勾选状态，避免 OpenSpec 工件与代码再次漂移
