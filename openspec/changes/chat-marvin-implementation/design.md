## 背景

Chat Marvin 是一个全新项目，需要构建完整的全栈聊天平台。前端使用 `@assistant-ui/react`，配合自定义运行时通过 SSE 流式传输连接 FastAPI 后端。所有用户必须通过 JWT 认证，对话按用户私有隔离。管理员通过独立的仪表盘界面管理模型和系统提示词。

**技术约束：**
- 前端：Vite + React + TypeScript，`@assistant-ui/react` UI 库，Zustand 状态管理，localStorage 持久化
- 后端：FastAPI 异步支持，SQLite + aiosqlite，SSE 流式传输
- 附件：Base64 编码，每文件 ≤5MB，前后端双重校验
- 认证：JWT (HS256)，除登录/注册外所有端点需认证
- 模型：OpenAI 兼容格式，支持 OpenAI/Anthropic/自定义供应商

## 目标 / 非目标

**目标：**
- 创建接近 ChatGPT 1:1 复刻的流式聊天体验
- 支持动态模型切换（管理员配置模型 → 用户立即可用）
- 按模型注入系统提示词（管理员配置，用户无感知）
- 处理文件/图片附件，支持 Ctrl+V 粘贴和拖放（≤5MB）
- 提供管理员仪表盘，管理模型/提示词/用户
- 维护按用户隔离的私有对话（不支持分享）

**非目标：**
- 移动端/响应式设计（暂时仅桌面端）
- 实时协作或对话分享
- 后端文件存储（Base64 随请求发送）
- 多语言支持（暂时仅中文 UI）

## 决策

### 决策 1：使用 `@assistant-ui/react` 配合 `useExternalStoreRuntime`

**选择：** 自定义运行时（`useExternalStoreRuntime`），而非 AI SDK 后端集成。

**理由：** 官方 `useChatRuntime`（来自 `react-ai-sdk`）是为 AI SDK 的 `streamText` 设计的。我们的后端使用 FastAPI 自定义 SSE 流，无法直接映射到 AI SDK 的 `generateText`/`streamText` 流程。`useExternalStoreRuntime` 提供对消息状态和流式行为的完全控制。

**否决的替代方案：** 使用 `useChatRuntime` 配合自定义 AI SDK provider。被否决，因为需要将 FastAPI SSE 包装为 AI SDK 流格式，增加复杂度却无实际收益。

### 决策 2：Base64 附件随每次请求发送

**选择：** 附件在前端 Base64 编码后随聊天请求体一起发送。

**理由：** 避免后端文件存储的复杂度。每条消息内联携带其附件。≤5MB 限制保持请求大小可控。

**否决的替代方案：** 上传到后端存储、返回 URL。被否决，保持后端简单（无需文件存储服务）。

### 决策 3：SQLite 配合 aiosqlite 异步数据库访问

**选择：** 使用 `aiosqlite` 实现完全异步的数据库操作。

**理由：** FastAPI 原生异步。使用同步 SQLite 会阻塞事件循环。aiosqlite 提供连接池模式所需的异步上下文管理器支持。

**否决的替代方案：** 使用 `aiosqlite` 配合连接池（通过 `create_pool` 创建）。对 SQLite 的单写入者限制来说过度设计。单连接配合上下文管理器已足够。

### 决策 4：JWT 认证配合 HTTPBearer

**选择：** 使用 `python-jose` 处理 JWT，`fastapi.security.HTTPBearer` 提取令牌。

**理由：** FastAPI 的标准方案。HTTPBearer 在令牌缺失时自动返回 403，简化认证中间件。

**否决的替代方案：** 基于 Cookie 的认证。被否决 - Bearer 令牌更显式，且在将来需要移动端时也能良好工作。

### 决策 5：手动格式的 SSE 流

**选择：** 使用 `StreamingResponse` 配合手动 SSE 格式 `data: {content}\n\n`。

**理由：** 简单且广泛兼容。AI SDK 和许多客户端期望此格式。FastAPI 的 `EventSourceResponse` 可用但为我们的场景增加了不必要的复杂度。

**否决的替代方案：** 使用 FastAPI 内置 SSE 支持。手动方式对分块和错误格式有更多控制权。

### 决策 6：用户和对话的软删除

**选择：** 使用 `deleted_at` 字段进行软删除，而非硬删除。

**理由：** 保持数据完整性。如果用户被误删，可以恢复。管理员可查看已删除的用户/对话。

## 风险 / 权衡

| 风险 | 缓解措施 |
|------|----------|
| SSE 流中断（网络问题） | 前端 AbortController 干净取消，重试机制 |
| Base64 膨胀（5MB 文件 → ~6.7MB base64） | 前后端严格执行 5MB 限制 |
| 长时间聊天中 JWT 令牌过期 | 返回 401，前端重定向到登录页 |
| SQLite 写入竞争（多并发用户） | SQLite 可合理处理；如需要可切换到 PostgreSQL |
| 系统提示词注入绕过 | 后端在注入前验证 model_id 属于已启用模型 |
| 管理员权限提升 | 管理员角色在中间件层检查，非用户可编辑 |

## 待解决问题

1. **对话标题生成**：应从用户第一条消息自动生成（前 20 字符）。需在聊天端点中实现。
2. **消息 Token 估算**：用于显示目的，是否需要估算 Token 用量？MVP 不需要但能改善用户体验。
3. **模型回退**：如果选中的模型失败（API 错误），是否自动尝试其他已启用模型？否 - 快速失败，让用户选择其他模型。
4. **附件图片预览**：助手消息中的图片附件是否内联显示？是，在消息气泡中解码显示。
5. **管理员注册**：如何创建第一个管理员？通过数据库种子脚本或秘密注册端点。**决策**：使用环境变量控制的数据库种子脚本。
