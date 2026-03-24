# Fix Image Delivery and Confirm Modal — Design

## Context

当前 change 的原始目标是两件事：
- 修复图片从前端附件到模型上下文的传递链路
- 用统一的 `ConfirmModal` 替换用户端会话删除确认

但在 Verify 阶段发现，现有实现还存在三处会直接影响这次 change 可用性的语义漂移：

1. **重新生成仅裁剪前端，不裁剪后端历史**  
   `onReload` 只截断内存消息，而 `/api/chat` 仍会再次插入一条 user message。结果是数据库历史出现重复提问，后续推理上下文失真；图片场景下还会丢失原始附件。
2. **SSE 解析依赖“一个网络 chunk = 一个完整事件”**  
   当前 `api.ts` 直接按 `\n` 分行，遇到跨 chunk 的 JSON 事件时会把协议碎片当正文输出，破坏正文/思考分流。
3. **删除失败态没有向 UI 传播**  
   `deleteConversation` 吞掉了非 2xx 失败，导致 `ConfirmModal` 会在删除失败时按成功路径关闭，形成“看起来删掉了，实际没删”的假成功。

因此，这次 change 必须从“视觉修补”升级为“聊天协议 + 删除流程可靠性修复”。否则 `tasks.md` 中的图片链路和确认弹窗都只是表面完成。

## Scope / Non-goals

### Scope

- 用户端图片发送链路（包括首次发送和重新生成）
- `/api/chat` 的重生成语义与历史一致性
- 前端 SSE 事件解析健壮性
- 用户端会话删除确认与失败态收口
- OpenAI-compatible provider 的图片输入映射与客户端缓存正确性

### Non-goals

- 不在本次 change 中为 Anthropic 增加图片输入支持
- 不在本次 change 中引入消息分支历史或“多版本回复”能力
- 不在本次 change 中批量替换 admin 页面的 `confirm`
- 不在本次 change 中扩展远程 `http(s)` 图片抓取；仅接受本地 `File`、`data:` URL、已有 `data_b64`

## Architecture Overview

```mermaid
flowchart LR
  U1[用户粘贴图片] --> P[ChatRuntimeProvider 预校验/归一化]
  P -->|成功| C[必要时创建会话]
  C --> S1[POST /api/chat]
  P -->|失败| E1[toast + 不创建空会话]

  U2[用户点击重新生成] --> R1[定位目标 user message]
  R1 --> S2[POST /api/chat + regenerate_message_id]
  S2 --> B1[chat.py 校验目标消息并裁剪尾部分支]
  B1 --> M[构建 llm_messages]
  M --> L[llm_service.stream_chat]

  L --> SSE[JSON SSE]
  SSE --> F[api.ts 帧缓冲解析]
  F --> RT[ChatRuntimeProvider 更新正文/思考]

  D[用户点击删除对话] --> CM[ConfirmModal]
  CM -->|确认| DEL[store.deleteConversation]
  DEL -->|成功| OK[关闭弹窗 + 清理状态]
  DEL -->|失败| ERR[保留弹窗 + toast]
```

## Key Decisions

### D1. 附件预处理必须先于任何副作用

**决策：**
- 图片附件归一化必须发生在 `createConversation`、`addMessage`、`POST /api/chat` 之前。
- 预处理失败时，只提示错误，不修改会话、不插入本地消息。

**原因：**
- 这符合 proposal 中“fail-fast”的承诺。
- 可以避免“图片转换失败却产生空会话”的脏状态。

**约束：**
- 允许输入形态：`File`、`data:image/...;base64,...`、对象中的 `data_b64`
- 字符串 URL 只接受 `data:` URL；普通远程 URL 直接视为不支持

### D2. 重新生成必须由后端显式支持，而不是前端假裁剪

**决策：**
- 扩展 `/api/chat` 请求体，新增可选字段 `regenerate_message_id`。
- 当前端调用重新生成时，后端以数据库中的目标 user message 作为真相来源，忽略前端传入的同名正文/附件。
- 后端在生成前删除目标 user message 之后的全部消息，再基于裁剪后的历史重新生成 assistant 回复。

**原因：**
- 当前系统没有消息分支模型，也没有消息软删除字段。
- 若只裁剪前端，不裁剪数据库，会导致后续请求使用错误历史。
- 若保留旧 assistant 回复再追加新回复，会让同一轮 user message 拥有多个 assistant 结果，破坏单线性对话模型。

**影响：**
- 重新生成行为被定义为“从该 user message 开始重写尾部分支”。
- 这是对现有 `onReload` 语义的正式收口，不新增分叉历史能力。

### D3. SSE 解析按完整事件帧处理，而不是按网络 chunk 处理

**决策：**
- `api.ts` 维护 `pendingBuffer`，使用 `TextDecoder.decode(value, { stream: true })` 追加文本。
- 仅按完整的 `\n\n` SSE 帧边界解析事件。
- 未完成帧留在缓冲区，等待下一次网络读取。

**原因：**
- 网络分片不可预测，不能假设一次 `reader.read()` 就拿到一个完整 JSON 事件。
- 这是思考内容分流可靠性的前提。

**边界：**
- 当前后端每个事件只发送单行 `data:`，前端无需引入泛化 SSE 库
- 但必须正确处理跨 chunk 分片和最终残余缓冲刷新

### D4. 删除流程以 API 结果为准，Modal 不自行假定成功

**决策：**
- `deleteConversation` 在非 2xx 响应时抛出异常，不吞错。
- `ConfirmModal` 仅在 `onConfirm` resolve 后关闭；reject 时保留弹窗。
- `Sidebar` 的待删会话状态只在成功删除或用户主动关闭时清理。

**原因：**
- 危险操作的反馈必须与真实后端结果一致。
- 这比在 store 层静默 toast 再返回更可靠，也更符合受控状态流。

### D5. Provider 边界要写死，但模型能力判定要允许人工覆盖

**决策：**
- 继续由后端统一判断模型是否支持图片输入。
- 当前 change 只支持 OpenAI-compatible content array 映射。
- 模型配置增加 `supports_vision` 可选覆盖字段：`true`/`false`/`null`（自动判断）。
- 自动判断规则参考 Cherry Studio 的做法，采用更完整的视觉启发式正则，同时优先尊重人工覆盖。
- Anthropic 维持明确 400 拒绝，不做半支持状态。
- `LLMService` 客户端缓存键必须包含 `api_url`，避免多自定义源复用错误 client。

**原因：**
- 这符合 KISS 和 YAGNI：先把当前主路径做正确，再考虑 provider 扩展。
- 这也避免把能力判定完全绑定在脆弱的模型命名规则上，给运营配置保留兜底手段。

## Detailed Design

### 1) 前端消息发送与附件预处理

#### 1.1 `ChatRuntimeProvider.onNew`

执行顺序调整为：

1. 提取文本 part
2. 校验已选择模型
3. 归一化图片附件
4. 若归一化失败，toast 并直接返回
5. 仅在需要时创建会话
6. 插入本地 user message
7. 发起流式请求

#### 1.2 附件归一化约束

- 新增或保留 `extractImageAttachments(parts)` 作为单一入口
- 每个 part 只要带 `type === "image"`，就尝试从以下来源按顺序提取：
  - `part.image instanceof File`
  - `part.image` / `part.src` / `part.url` 中的 `data:` URL
  - `part.image.data_b64`
  - `part.image.file instanceof File`
- 发现远程 `http(s)` URL 时，报“当前仅支持本地图片或 data URL”
- 任一附件失败即整次发送失败，不做部分发送

#### 1.3 `onReload` 重生成行为

- 重新生成时，前端必须定位目标 user message：
  - 取 `parentId` 对应 user message
  - 若 `parentId` 不是 user message，则回退到最近一条 user message
- 从 store 中读取该 user message 的 `id`、`content`、`attachments`
- 调用 `streamChat(..., { regenerateMessageId })`
- 前端仍可先裁剪本地消息列表用于即时 UI，但这不再被视为真实历史来源；真实裁剪由后端负责

### 2) `/api/chat` 请求契约与历史收口

#### 2.1 请求模型

`ChatRequest` 增加：

- `regenerate_message_id: str | None = None`

兼容策略：
- 首次发送：`regenerate_message_id` 为空，沿用现有流程
- 重新生成：前端仍可传 `message`，但后端以数据库中的目标 user message 为准

#### 2.2 后端重生成流程

当 `regenerate_message_id` 存在时：

1. 校验该消息属于当前用户的当前会话
2. 校验该消息角色为 `user`
3. 读取该消息的 `content` 与 `attachments`
4. 找到该消息在当前会话中的数据库顺序边界
5. 删除该消息之后的全部消息
6. 不再新增一条重复 user message
7. 基于裁剪后的历史重新生成 assistant 回复

#### 2.3 顺序边界

由于 `created_at` 精度不足以安全区分同秒内的多条消息，本次实现应在会话内查询中使用稳定顺序：

- 读取历史时采用 `ORDER BY created_at ASC, rowid ASC`
- 重生成裁剪边界使用目标消息对应的 SQLite `rowid`

这里不引入新的显式排序字段，保持最小变更。

### 3) 后端多模态映射

#### 3.1 首次发送

- 若请求中存在 `attachments`：
  - 先执行大小与格式校验
  - 若模型不支持图片输入，立即返回 400
  - 将 user message 的文本与图片组装为 content array

#### 3.2 历史回放

- 从数据库读取历史 user message 时，通过统一函数将 `content + attachments` 映射为：
  - 纯文本 `str`
  - 或 OpenAI-compatible `[{ type: "text" }, { type: "image_url" }]`

#### 3.3 Provider 约束

- `openai` / `custom`：允许进入图片分支
- `anthropic`：继续返回“暂不支持图片输入”

#### 3.4 模型能力判定来源

- 判定顺序为：
  1. 模型配置中的 `supports_vision` 人工覆盖
  2. 基于 `model_id` 与 `name` 的启发式正则
  3. 默认不支持
- 正则覆盖范围至少应包含 OpenAI、Gemini、Claude 3/4、Grok 4、Qwen VL/Omni、GLM-4V、InternVL、MiniCPM-V 等已知视觉模型族
- 对明确排除的纯文本/推理模型（如 `o1-preview`、`o3-mini` 等）需保留排除规则

### 4) SSE 事件解析

#### 4.1 前端解析器职责

`frontend/services/api.ts` 中的流式读取逻辑需要：

- 维护 `pendingBuffer`
- 每次 `reader.read()` 后只处理完整帧
- 每个完整帧提取一条 `data: ...`
- JSON 成功时按 `type === "thinking"` / `"text"` 分发
- JSON 失败时只在确认是完整旧协议纯文本帧时走 fallback，不能把半截数据直接渲染

#### 4.2 与 `ChatRuntimeProvider` 的边界

- `api.ts` 只负责传输层完整帧解析
- `ChatRuntimeProvider` 继续负责字段级思考内容与 `<think>` 标签级 fallback
- 两层职责不能混合

### 5) 删除确认流程

#### 5.1 Store 层

- `deleteConversation` 在以下场景必须抛错：
  - 401
  - 404
  - 其他非 2xx
- 只有删除成功时才更新：
  - `conversations`
  - `currentConversationId`

#### 5.2 `ConfirmModal`

- 内部继续管理 `isSubmitting`
- 请求期间禁用：
  - 关闭按钮
  - ESC
  - 点击遮罩关闭
  - 确认按钮重复点击
- `onConfirm` reject 时：
  - 保持打开
  - 统一 toast 错误

#### 5.3 `Sidebar`

- 打开弹窗时记录 `pendingDeleteConversationId`
- 成功删除后：
  - 清理待删状态
  - 若删除的是当前会话，则清空当前会话
- 失败时：
  - 不清空待删状态
  - 由 modal 保持当前上下文，便于重试或取消

## Files Affected

### Frontend

- `frontend/components/ChatRuntimeProvider.tsx`
  - 调整发送顺序
  - 复用重生成目标 user message 的附件
  - 传递 `regenerateMessageId`
- `frontend/services/api.ts`
  - 扩展请求体
  - 重写 SSE 完整帧解析
- `frontend/stores/chatStore.ts`
  - 让 `deleteConversation` 对失败显式抛错
- `frontend/components/layout/Sidebar.tsx`
  - 删除流程只在成功后收口
- `frontend/components/ui/confirm-modal.tsx`
  - 保持异步确认失败时不关闭
- `frontend/app/admin/models/page.tsx`
  - 提供视觉能力人工覆盖开关
- `frontend/services/adminApi.ts`
  - 透传模型视觉能力覆盖字段

### Backend

- `backend/database.py`
  - 为模型表增加 `supports_vision` 列及兼容迁移
- `backend/routers/admin.py`
  - 管理后台模型 CRUD 支持视觉能力覆盖
- `backend/routers/models.py`
  - 用户端模型列表返回视觉能力覆盖字段
- `backend/routers/chat.py`
  - 扩展 `ChatRequest`
  - 新增重生成裁剪逻辑
  - 统一历史顺序与多模态映射
  - 基于人工覆盖 + 启发式规则判定视觉能力
- `backend/services/llm_service.py`
  - 修复 client cache key

## Security / Reliability

- 不信任前端的“模型支持图片”判断，仍以后端校验为准
- 日志中不得输出图片 base64 原文
- 删除与重生成都必须以数据库结果为单一真相来源
- 重生成尾部裁剪是显式行为，避免旧分支和新分支并存

## Rollout / Rollback

### Rollout

1. 先完成聊天链路语义修复
2. 再收口删除确认失败态
3. 最后做 lint / build / 手工回归

### Rollback

- 可以单独回滚 `ConfirmModal` 接入，不影响聊天协议修复
- 若聊天链路出现问题，应整体回滚 `ChatRuntimeProvider`、`api.ts`、`chat.py` 的配套改动，避免前后端契约不一致
