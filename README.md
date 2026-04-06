# LLM-Succubus (Chat Marvin)

LLM-Succubus 是一个全栈 LLM 聊天平台，由 FastAPI 后端和 Next.js 前端组成。它支持多模型切换、流式对话输出（SSE）、多模态输入（图片和文件附件）以及完善的会话管理功能。

## 项目特点

- 核心架构：采用 FastAPI (Python) 提供高性能异步后端服务，Next.js (TypeScript) 构建响应式前端界面。
- 模型支持：内置对 OpenAI、Anthropic 等主流 LLM 提供商的支持，并允许通过管理界面自定义模型配置（API Key、Base URL 等）。
- 实时交互：通过 Server-Sent Events (SSE) 实现流式响应，提供丝滑的聊天体验。
- 多模态能力：支持图片识别与文本附件读取（针对支持视觉的模型）。
- 会话管理：自动生成会话标题，支持历史消息持久化与重新生成功能。
- 权限管理：内置 JWT 身份验证，区分管理员与普通用户，管理员可直接通过 API/管理界面配置系统模型。
- 轻量级存储：使用 SQLite (aiosqlite) 作为默认数据库，无需复杂配置即可快速启动。

## 技术栈

### 后端 (backend)
- 框架: FastAPI
- 数据库: SQLite (aiosqlite)
- 异步任务: asyncio
- 验证/序列化: Pydantic
- 身份验证: JWT (python-jose), bcrypt
- LLM SDK: openai, anthropic

### 前端 (frontend)
- 框架: Next.js (App Router)
- 语言: TypeScript
- 状态管理: Zustand
- UI 组件: shadcn/ui, Radix UI, Lucide React
- 样式: Tailwind CSS
- 聊天组件: @assistant-ui/react

## 快速开始

### 后端启动

1. 进入后端目录:
   ```bash
   cd backend
   ```
2. 安装依赖:
   ```bash
   pip install -r requirements.txt
   ```
3. 设置环境变量（可选）:
   - `FIRST_ADMIN_USERNAME`: 初始管理员用户名
   - `FIRST_ADMIN_PASSWORD`: 初始管理员密码
4. 运行服务:
   ```bash
   uvicorn backend.main:app --reload
   ```
   后端服务将运行在 `http://127.0.0.1:8000`。

### 前端启动

1. 进入前端目录:
   ```bash
   cd frontend
   ```
2. 安装依赖:
   ```bash
   npm install
   # 或者
   pnpm install
   ```
3. 运行开发服务器:
   ```bash
   npm run dev
   ```
   前端服务将运行在 `http://localhost:3000`。

## 项目结构

```text
.
├── backend/                # FastAPI 后端源码
│   ├── routers/            # 路由模块 (auth, chat, models, conversations, admin)
│   ├── services/           # 业务逻辑 (LLM 处理, Prompt 管理)
│   ├── database.py         # 数据库初始化与操作
│   └── main.py             # 应用程序入口
├── frontend/               # Next.js 前端源码
│   ├── app/                # 页面路由
│   ├── components/         # UI 组件
│   ├── services/           # 接口请求封装
│   └── stores/             # 状态管理
└── openspec/               # 项目规格说明与设计文档
```

## 许可证

本项目遵循 MIT 许可证。
