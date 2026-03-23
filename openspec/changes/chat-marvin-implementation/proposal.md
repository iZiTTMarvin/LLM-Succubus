## 为什么

我们需要一个名为 "Chat Marvin" 的 ChatGPT 风格聊天平台，提供接近官方 ChatGPT 1:1 复刻的体验。平台必须支持多模型动态切换（管理员可配置）、图片/文件附件（≤5MB，支持粘贴或拖放）、以及独立的管理员仪表盘用于配置模型 API 和系统提示词。所有用户需要认证，对话按用户隔离。

## 变更内容

本次实现将创建一个完整的全栈聊天应用：

1. **前端 (Vite + React + TypeScript)**
   - 使用 `@assistant-ui/react` 作为 UI 库，配合自定义运行时对接 FastAPI 后端
   - 流式聊天 UI，支持打字指示器和附件
   - 侧边栏包含对话列表、搜索和模型选择器
   - 主题切换（深色/浅色）
   - 使用 localStorage 持久化对话状态

2. **后端 (FastAPI + SQLite)**
   - JWT 认证（登录/注册），面向所有用户和管理员
   - 流式 SSE 聊天端点（`/api/chat`），支持多模型路由
   - OpenAI 兼容 API 格式用于模型集成
   - 管理员 CRUD 端点，管理模型、提示词和用户
   - Base64 附件处理（≤5MB 校验）

3. **数据库 (SQLite)**
   - 用户表 (id, username, password_hash, role)
   - 模型表 (id, name, provider, api_url, api_key, model_id, enabled)
   - 提示词表 (id, model_id, name, system_prompt, enabled)
   - 对话表 (id, user_id, title, model_id)
   - 消息表 (id, conversation_id, role, content, attachments, model_id)

4. **功能特性**
   - 系统提示词注入（仅管理员可配，用户无感知）
   - 动态模型发现（管理员添加模型 → 立即出现在前端）
   - 按用户隔离的私有对话
   - 暂时仅支持桌面端

## 能力

### 新增能力

- `user-auth`：基于 JWT 的用户认证（登录、注册、令牌验证）
- `chat-streaming`：基于 SSE 的实时流式聊天，支持多模型路由和系统提示词注入
- `file-attachments`：通过 Ctrl+V 粘贴或拖放上传图片/文件，Base64 编码，≤5MB 限制
- `conversation-management`：创建、删除、切换和搜索对话（按用户私有）
- `admin-dashboard`：仅管理员可用的模型、系统提示词和用户管理 CRUD

### 修改的能力

<!-- 无已有能力被修改 - 本项目为全新项目 -->

## 影响

- **新增目录**：`frontend/`（Vite + React + TypeScript）、`backend/`（FastAPI + SQLite）
- **新增 API 端点**：`/api/auth/*`、`/api/chat`、`/api/models`、`/api/conversations/*`、`/api/admin/*`
- **新增依赖**：`@assistant-ui/react`、`ai`（Vercel AI SDK）、`zustand`（前端）；`fastapi`、`openai`、`anthropic`、`python-jose`、`aiosqlite`（后端）
- **数据库**：新建 SQLite 文件，包含 5 张表和索引
- **破坏性变更**：无（全新项目）
