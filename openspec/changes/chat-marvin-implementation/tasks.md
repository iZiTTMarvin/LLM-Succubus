## 1. 阶段一：项目脚手架

- [ ] 1.1 在 `frontend/` 目录使用 `npx assistant-ui@latest create -t minimal` 初始化前端
- [ ] 1.2 安装额外前端依赖：`zustand`、`nanoid`、`ai`、`@assistant-ui/react`、`@assistant-ui/react-ai-sdk`
- [ ] 1.3 创建后端目录结构：`backend/main.py`、`backend/database.py`、`backend/models.py`、`backend/routers/`、`backend/services/`
- [ ] 1.4 创建 `backend/requirements.txt`，包含所有 Python 依赖
- [ ] 1.5 设置 SQLite 数据库，创建全部 5 张表（users、models、prompts、conversations、messages）及索引
- [ ] 1.6 使用 aiosqlite 创建数据库连接模块和初始化脚本

## 2. 阶段一：认证系统

- [ ] 2.1 实现 `backend/routers/auth.py`，包含 POST /api/auth/register 端点（用户名唯一性、bcrypt 密码哈希）
- [ ] 2.2 实现 POST /api/auth/login 端点（凭证验证、python-jose JWT 生成）
- [ ] 2.3 使用 HTTPBearer 和 get_current_user 依赖创建 JWT 验证中间件
- [ ] 2.4 为仅管理员端点创建 require_admin 依赖
- [ ] 2.5 创建管理员种子脚本，通过环境变量创建首个管理员（FIRST_ADMIN_USERNAME、FIRST_ADMIN_PASSWORD）
- [ ] 2.6 实现前端认证 API 服务（`frontend/src/services/authApi.ts`）
- [ ] 2.7 创建前端登录/注册页面，包含表单验证
- [ ] 2.8 实现 JWT 令牌 localStorage 存储和 Zustand 认证状态

## 3. 阶段二：流式聊天 API

- [ ] 3.1 创建 `backend/services/llm_service.py`，包含多模型 LLM 客户端工厂（OpenAI、Anthropic、自定义）
- [ ] 3.2 实现 `stream_chat()` 异步生成器用于 SSE 流式传输
- [ ] 3.3 创建 `POST /api/chat` 端点，包含模型验证、系统提示词注入、消息持久化
- [ ] 3.4 实现对话上下文加载（加载历史消息用于后续对话）
- [ ] 3.5 实现自动标题生成（用户第一条消息的前 20 字符）
- [ ] 3.6 创建 `GET /api/models` 端点，面向用户的模型列表（仅已启用，不含 api_key）
- [ ] 3.7 创建 `GET /api/conversations` 端点，按用户过滤
- [ ] 3.8 创建 `POST /api/conversations` 端点用于新建对话
- [ ] 3.9 创建 `DELETE /api/conversations/{id}` 端点，软删除
- [ ] 3.10 创建 `GET /api/conversations/{id}/messages` 端点

## 4. 阶段二：前端聊天 UI

- [ ] 4.1 使用 `useExternalStoreRuntime` 为 FastAPI SSE 后端设置自定义运行时
- [ ] 4.2 创建 `ComposerPrimitive` 封装，包含输入框、发送按钮、附件预览
- [ ] 4.3 使用 `ThreadPrimitive` 实现 `MessageList` 可滚动消息组件
- [ ] 4.4 使用 `MessagePrimitive` 创建 `MessageBubble` 组件，支持角色变体
- [ ] 4.5 使用 Zustand store 的 `updateStreamingMessage` 实现流式文本更新
- [ ] 4.6 在流式传输期间添加带动画点的打字指示器
- [ ] 4.7 创建 `Sidebar`，包含对话列表、搜索过滤、新建聊天按钮
- [ ] 4.8 在 TopNav 中实现模型选择器下拉菜单
- [ ] 4.9 创建 `AppLayout`，侧边栏 + 主聊天区域布局（260px 侧边栏，flex 主区域）
- [ ] 4.10 连接 `useStreamChat` hook 用于发送消息和处理 SSE

## 5. 阶段二：对话管理

- [ ] 5.1 实现 `useConversations` hook 用于对话列表管理
- [ ] 5.2 实现对话切换（点击项目 → 加载消息，更新 currentConversationId）
- [ ] 5.3 在侧边栏实现对话搜索/过滤
- [ ] 5.4 实现带确认的删除对话功能
- [ ] 5.5 通过 Zustand persist 将 currentConversationId 和主题持久化到 localStorage

## 6. 阶段三：文件附件

- [ ] 6.1 实现 `useFileUpload` hook，包含 `handlePaste()` 处理 Ctrl+V 图片捕获
- [ ] 6.2 实现 `handleDrop()` 处理拖放文件上传
- [ ] 6.3 在前端添加 5MB 大小验证和 toast 错误提示
- [ ] 6.4 通过 FileReader API 实现 Base64 编码
- [ ] 6.5 创建附件预览组件（图片缩略图、非图片文件图标）
- [ ] 6.6 实现移除附件按钮
- [ ] 6.7 将附件数据添加到聊天请求体
- [ ] 6.8 后端附件验证（大小检查、图片格式检查）
- [ ] 6.9 在消息气泡中显示附件（图片内联显示、文件显示图标）

## 7. 阶段四：管理员仪表盘

- [ ] 7.1 创建管理员登录页面（与用户登录分离）
- [ ] 7.2 创建管理员布局，包含侧边栏导航
- [ ] 7.3 实现管理员模型 CRUD 页面（列表、创建表单、编辑表单、删除）
- [ ] 7.4 实现管理员提示词 CRUD 页面（按模型列表、创建、编辑、删除）
- [ ] 7.5 实现管理员用户管理页面（用户列表、查看详情）
- [ ] 7.6 创建 `GET /api/admin/models`（所有模型，含 api_key）
- [ ] 7.7 创建 `POST /api/admin/models` 端点
- [ ] 7.8 创建 `PUT /api/admin/models/{id}` 端点
- [ ] 7.9 创建 `DELETE /api/admin/models/{id}` 端点（软删除）
- [ ] 7.10 创建 `GET /api/admin/prompts` 端点
- [ ] 7.11 创建 `POST /api/admin/prompts` 端点
- [ ] 7.12 创建 `PUT /api/admin/prompts/{id}` 端点
- [ ] 7.13 创建 `DELETE /api/admin/prompts/{id}` 端点
- [ ] 7.14 创建 `GET /api/admin/users` 端点

## 8. 阶段五：打磨与增强

- [ ] 8.1 使用 CSS 变量实现深色/浅色主题切换
- [ ] 8.2 添加带实时过滤的对话搜索
- [ ] 8.3 使用 localStorage 持久化所有对话状态
- [ ] 8.4 添加错误 toast 通知（401 重定向、网络错误等）
- [ ] 8.5 添加对话列表、消息加载的加载状态
- [ ] 8.6 添加无对话、无消息时的空状态插图
- [ ] 8.7 实现新消息时平滑滚动到底部
- [ ] 8.8 添加键盘快捷键（Enter 发送、Escape 取消流式传输）
- [ ] 8.9 在消息操作栏添加"重新生成回复"操作
- [ ] 8.10 在消息操作栏添加"复制消息"操作

## 9. 测试与验证

- [ ] 9.1 运行前端构建，验证无 TypeScript 错误
- [ ] 9.2 运行后端，验证所有端点正确响应
- [ ] 9.3 测试完整聊天流程：登录 → 创建对话 → 发送消息 → 接收流式响应
- [ ] 9.4 测试文件附件：粘贴图片 → 发送 → 查看预览 → 接收响应
- [ ] 9.5 测试管理员流程：管理员登录 → 添加模型 → 添加提示词 → 验证用户可使用
- [ ] 9.6 验证 SSE 流式传输工作正常（响应逐步显示）
- [ ] 9.7 验证对话持久化（刷新页面 → 对话仍在）
