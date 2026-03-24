# Fix Image Delivery and Confirm Modal — Design

## Context

当前实现中：
- 前端附件 UI 与消息发送存在语义错位：显示层可见附件，不等于发送层可用附件。
- 后端 `chat.py` 已存储 `attachments`，但发往 LLM 的 `llm_messages` 仅使用 `role/content` 文本，导致图片未进入模型上下文。
- 删除会话仍基于浏览器原生确认框，无法与现有 Tailwind 设计系统一致，也无法处理异步 loading 防重入。

## Architecture Overview

```mermaid
flowchart LR
  U[用户粘贴图片] --> C[Composer/Attachment Parts]
  C --> R[ChatRuntimeProvider 附件归一化]
  R --> A[POST /api/chat attachments]
  A --> B[chat.py 校验与持久化]
  B --> M[构建多模态 llm_messages]
  M --> L[llm_service.stream_chat]

  D[用户点击删除会话] --> CM[ConfirmModal 打开]
  CM -->|确认| S[Sidebar delete handler]
  S -->|loading| API[DELETE /api/conversations/:id]
  API --> OK[关闭弹窗+更新状态]
```

## Key Decisions

### D1. 附件归一化在前端完成，后端只做边界校验与协议映射

**方案 A（推荐）**：
- 前端将图片统一归一为 `[{ type: "image", name, data_b64 }]`。
- 后端只验证大小/格式，并在构建 llm_messages 时转换为 provider 所需结构。

**方案 B**：后端直接接收多形态附件并负责解析。

**取舍**：
- A 更符合边界职责，减少后端分支复杂度，便于测试；
- B 对后端耦合更强，长期维护成本更高。

### D2. ConfirmModal 采用现有 Radix Dialog 体系，不强依赖 Framer Motion

**方案 A（推荐）**：
- 基于现有 `components/ui/dialog.tsx` 扩展 `ConfirmModal`，用 Tailwind + tw-animate 完成动效。

**方案 B**：新增 `framer-motion` 实现动画。

**取舍**：
- A 零新增依赖，风险小、风格一致；
- B 动效更强，但引入额外包体和维护成本。可在后续统一动画策略时再引入。

### D3. 删除动作使用异步受控确认

- `ConfirmModal` 提供 `onConfirm: () => Promise<void> | void`。
- 组件内部管理 `isSubmitting`，请求期间禁用关闭与确认按钮，防止重复提交。
- 成功后自动关闭，失败保留弹窗并显示错误（toast）。

## Detailed Design

### 1) 图片传输链路

#### 1.1 前端附件提取归一化
- 入口：`ChatRuntimeProvider.tsx` 的 `onNew`。
- 新增归一化函数（示意）：
  - `extractImageAttachments(parts): Promise<AttachmentPayload[]>`
  - 兼容：`File`、`data:image/...;base64,...`、已有 `data_b64`。
- 任一附件转换失败时，给出 toast，并阻止本次发送（fail-fast）。

#### 1.2 后端 LLM 消息构建
- 入口：`backend/routers/chat.py`。
- 将当前仅文本的 `llm_messages` 构建改为可包含图片内容（对支持多模态的 provider 采用 OpenAI-compatible content array）。
- 回退策略：
  - 若模型/提供方不支持图片，返回明确 4xx 错误信息，而不是静默忽略。

#### 1.3 可观测性
- 后端在附件处理与映射失败时记录结构化错误日志（不含敏感图片原文）。

### 2) ConfirmModal 组件

#### 2.1 组件接口（目标）
- `open`, `onOpenChange`
- `title`, `description`
- `confirmText`, `cancelText`
- `variant="danger" | "default"`
- `onConfirm`（支持 async）
- `closeOnOverlayClick`, `closeOnEsc`（默认 true）

#### 2.2 样式/交互
- 遮罩：`backdrop-blur` + 半透明暗色层（磨砂玻璃）
- 面板：现代简约、深色模式自适应
- 按钮：取消=ghost；确认=danger（红底）
- 动效：沿用现有 dialog 动画（可平滑接入 motion）

#### 2.3 z-index 规范
- Modal overlay/content 使用高于现有 `z-50` 的层级（建议 `z-[80]`/`z-[90]`）并集中到组件内部常量。

### 3) 侧边栏删除流程

- `Sidebar.tsx` 中从即时 confirm 改为：
  1. 记录待删会话 id
  2. 打开 ConfirmModal
  3. `onConfirm` 调用 store `deleteConversation`
  4. 成功后关闭弹窗并清理待删状态
- 若删除当前会话，保持现有 `currentConversationId` 清空逻辑。

## Security / Reliability

- 附件仍执行服务端大小与格式验证，防止伪造 payload 绕过前端。
- 错误信息对用户可读，对日志可追踪；避免泄露 token、base64 原文。
- 异步删除过程禁用重复提交，避免并发删除导致状态错乱。

## Rollout / Rollback

- 小步上线：先修链路与弹窗，不做跨页面批量替换。
- 回滚路径：可单独回滚 ConfirmModal 替换，不影响聊天链路。

