# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> 核心真相来源在 `AGENTS.md`，修改代码前必须阅读。

## 启动命令

```bash
# 后端（必须从项目根目录 LLM聊天平台/ 执行，不能从 backend/ 内执行）
$env:FIRST_ADMIN_USERNAME="admin"; $env:FIRST_ADMIN_PASSWORD="admin123"; uvicorn backend.main:app --reload

# 前端
cd frontend && npm run dev
```

## 前端常用命令

```bash
cd frontend
npm run dev      # 开发服务器
npm run build    # 生产构建
npm run lint     # ESLint
```

## 架构概览

**前后端分离**：前端 `localhost:3000`，后端 `localhost:8000`，通过 `NEXT_PUBLIC_API_URL` 环境变量连接。

### 前端核心数据流

```
Zustand (chatStore.ts)
  └── ChatRuntimeProvider.tsx   ← assistant-ui ↔ Zustand 桥接层（含流式 SSE、附件提取、思考状态）
        └── thread.tsx           ← 聊天线程 UI（ThinkingBlock + 消息列表）
```

- **状态层**：`stores/chatStore.ts` — 对话列表、当前会话、模型选择、主题，均持久化到 localStorage
- **API 层**：`services/api.ts`（用户端）/ `services/adminApi.ts`（管理后台）
- **认证**：`contexts/AuthContext.tsx` → JWT token 存 localStorage，页面级守卫在 `app/page.tsx`
- **路由**：Next.js App Router，管理后台在 `/admin/*`，需 `is_admin` 权限

### 后端核心结构

```
backend/main.py          ← FastAPI 入口，lifespan 初始化 DB + 管理员账号
backend/database.py      ← SQLite 初始化、用户 CRUD、get_db_dep 依赖注入
backend/routers/
  ├── auth.py            ← /api/auth/* JWT 认证
  ├── chat.py            ← /api/chat SSE 流式对话
  ├── conversations.py   ← /api/conversations CRUD
  ├── models.py          ← /api/models 模型列表
  └── admin/             ← /api/admin/* 管理后台接口
backend/services/
  ├── llm_service.py     ← OpenAI-compatible 流式调用（使用 .create(stream=True)）
  └── prompt_service.py  ← 系统提示词注入
```

### 关键实现细节

- **思考块**：`ThinkingBlock.tsx` 渲染模型思考过程，`ChatRuntimeProvider.tsx` 负责从流中提取 `<thinking>` 内容
- **流式响应**：后端使用 `StreamingResponse` + async generator，前端 `services/api.ts` 用 `fetch` + `ReadableStream`
- **附件**：仅支持图片（jpg/png/gif/webp）和文档（pdf/txt/md），大小限制 10MB
- **对话持久化**：前端发完消息后调用 `/api/conversations/{id}/messages` 保存到 SQLite

## 技术栈速查

| 层级 | 技术 |
|------|------|
| 前端框架 | Next.js 16 + React 19 + TypeScript |
| 聊天 UI | @assistant-ui/react v0.12 (Primitives 模式) |
| 状态管理 | Zustand v5 + persist |
| 样式 | TailwindCSS 4 + shadcn/ui (oklch 色彩) |
| Toast | sonner v2 |
| 后端 | FastAPI + aiosqlite (SQLite) |
| 认证 | JWT HS256 (python-jose + bcrypt) |

## 代码规范

- 前端：TypeScript 严格模式，组件用 `FC` 类型，注释中文
- 后端：Python 3.12+，docstring 英文，注释中文
- 所有代码变更应先通过 openspec 提案（`/opsx:propose`）
