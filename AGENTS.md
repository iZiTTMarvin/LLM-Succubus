# Chat Marvin — AGENTS.md

> 项目真相来源（Single Source of Truth）。所有 AI Agent 和开发者必须在修改代码前阅读此文件。

---

## 一、项目概述

**Chat Marvin** 是一个类 ChatGPT 聊天平台，支持多模型动态切换、图片/文件上传、流式响应、后台管理系统。

- **项目规划文档**: `项目规划-ChatMarvin.md`
- **部署方式**: 前后端分离，本地开发

---

## 二、技术栈

| 层级 | 技术 | 版本/说明 |
|------|------|-----------|
| 前端框架 | Next.js + React + TypeScript | Next.js 16.x（注意：规划为 Vite，实际采用 Next.js） |
| 聊天 UI | @assistant-ui/react | v0.12.x，基于 Primitives 模式 |
| 状态管理 | Zustand + persist | v5.x，localStorage 持久化 |
| 后端框架 | FastAPI (Python) | v0.115+ |
| 数据库 | SQLite (aiosqlite) | 异步访问 |
| 认证 | JWT (HS256) | python-jose + bcrypt |
| 样式 | TailwindCSS 4 + shadcn/ui | oklch 色彩系统 |
| Toast 通知 | sonner | v2.x，全局 toast 通知 |

---

## 三、项目结构

```
LLM聊天平台/
├── frontend/                    # Next.js 前端
│   ├── app/                     # Next.js App Router
│   │   ├── page.tsx             # 主页（认证守卫 → AppLayout）
│   │   ├── login/page.tsx       # 登录/注册页
│   │   ├── admin/               # 管理后台（Phase 4）
│   │   │   ├── layout.tsx       # AdminLayout（权限守卫 + 侧边导航）
│   │   │   ├── page.tsx         # 管理首页（重定向到 /admin/models）
│   │   │   ├── models/page.tsx  # 模型管理（CRUD 表格）
│   │   │   ├── prompts/page.tsx # 提示词管理（CRUD 表格）
│   │   │   └── users/page.tsx   # 用户列表（只读）
│   │   ├── layout.tsx           # 根布局（AuthProvider, TooltipProvider, Toaster）
│   │   └── globals.css          # 全局样式（light/dark 变量 + typing-dot 动画）
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx    # 主布局（Sidebar + TopNav + Thread）
│   │   │   ├── Sidebar.tsx      # 侧边栏（对话列表、搜索、新建、管理入口）
│   │   │   └── TopNav.tsx       # 顶部导航（模型选择、主题切换）
│   │   ├── ChatRuntimeProvider.tsx  # assistant-ui ↔ Zustand 桥接层（含附件提取 + 思考状态）
│   │   ├── ThinkingBlock.tsx    # 思考块（呼吸动画 + 计时 + 折叠）
│   │   ├── WelcomeTypewriter.tsx # 打字机欢迎语（随机文案 + 逐字动画）
│   │   ├── TypingIndicator.tsx  # 打字指示器（三圆点 bounce 动画）
│   │   ├── thread.tsx           # 聊天线程（ThinkingBlock + WelcomeTypewriter + 消息列表）
│   │   ├── attachment.tsx       # 附件 UI（预览、上传、删除）
│   │   ├── markdown-text.tsx    # Markdown 渲染
│   │   ├── tool-fallback.tsx    # 工具调用回退 UI
│   │   ├── tooltip-icon-button.tsx
│   │   └── ui/                  # shadcn/ui 基础组件
│   ├── contexts/
│   │   └── AuthContext.tsx       # 认证上下文（登录状态、数据加载）
│   ├── services/
│   │   ├── api.ts               # 用户端 API 调用层（streamChat, fetchModels 等）
│   │   └── adminApi.ts          # 管理后台 API 调用层（模型/提示词/用户 CRUD）
│   ├── stores/
│   │   └── chatStore.ts         # Zustand 全局状态（含主题同步 + toast 通知）
│   └── lib/
│       └── utils.ts             # cn() 工具函数
│
├── backend/                     # FastAPI 后端
│   ├── main.py                  # 应用入口（lifespan, CORS, 路由注册）
│   ├── database.py              # SQLite 初始化 + 用户 CRUD + get_db_dep
│   ├── models.py                # Pydantic 数据模型
│   ├── routers/
│   │   ├── auth.py              # /api/auth/* 认证（登录/注册/JWT/me）
│   │   ├── chat.py              # /api/chat SSE 流式对话（使用 prompt_service）
│   │   ├── models.py            # /api/models 用户可见模型列表
│   │   ├── conversations.py     # /api/conversations CRUD + 消息查询
│   │   └── admin.py             # /api/admin/* 管理员接口（模型/提示词/用户）
│   ├── services/
│   │   ├── llm_service.py       # 多模型 LLM 客户端工厂
│   │   ├── prompt_service.py    # 系统提示词查询服务
│   │   └── __init__.py
│   └── requirements.txt
│
├── AGENTS.md                    # ← 本文件
├── 项目规划-ChatMarvin.md        # 项目规划文档
└── .gitignore
```

---

## 四、架构决策记录

### AD-001: 前端框架选择 Next.js 而非 Vite
- **原因**: `npx assistant-ui create` 默认生成 Next.js 项目
- **影响**: 使用 App Router，`"use client"` 标注客户端组件
- **状态**: 已确定

### AD-002: assistant-ui External Store Runtime 模式
- **原因**: 需要自定义后端（FastAPI SSE），不使用 Vercel AI SDK 的默认 runtime
- **实现**: `ChatRuntimeProvider.tsx` 通过 `useExternalStoreRuntime` 桥接 Zustand store
- **关键路径**: `onNew` → `streamChat()` → SSE → `updateStreamingMessage`
- **状态**: 已确定

### AD-003: 认证架构
- **方案**: JWT + zustand persist（token 存 localStorage）
- **流程**: `AuthContext.checkAuth()` → `/api/auth/me` 验证 → 加载 models + conversations
- **状态**: 已确定

### AD-004: 数据库连接统一（已修复）
- **方案**: `database.py` 提供 `get_db`（context manager）和 `get_db_dep`（FastAPI Depends async generator）
- **变更**: 所有 router 统一导入 `get_db_dep`，移除各自内联的硬编码 `get_db`
- **状态**: 已完成（2026-03-23）

### AD-005: 管理后台前端架构
- **方案**: `app/admin/` 目录 + 独立 `AdminLayout`（权限守卫 + 侧边导航）
- **路由**: `/admin/models`, `/admin/prompts`, `/admin/users`
- **权限**: AdminLayout 中检查 `user.role === 'admin'`，非管理员重定向到主页
- **状态**: 已完成（2026-03-23）

### AD-006: Toast 通知方案
- **方案**: 使用 `sonner` 库（shadcn/ui 官方推荐）
- **集成**: `layout.tsx` 中 `<Toaster />`，全局可用 `toast.error()` / `toast.success()`
- **替代了**: `alert()` 和 `console.error()` 的用户可见错误提示
- **状态**: 已完成（2026-03-23）

### AD-007: 附件桥接方案
- **方案**: `ChatRuntimeProvider.onNew` 中提取 `AppendMessage.content` 的 image parts，使用 FileReader → Base64 转换，传给 `streamChat`
- **关键函数**: `fileToBase64()` — File → Base64（去除 data: 前缀）
- **状态**: 已完成（2026-03-23）

### AD-008: 提示词服务提取
- **方案**: 从 `chat.py` 中提取系统提示词查询逻辑到 `services/prompt_service.py`
- **函数**: `get_system_prompt(db, model_id)` — 查询指定模型的启用提示词
- **状态**: 已完成（2026-03-23）

### AD-009: 思考块架构
- **SSE 协议**: `chat.py` 在流式回答前发送 `[THINKING_START]` / `[THINKING_END]` 标记
- **前端解析**: `api.ts` 的 `streamChat` 支持 `StreamChatCallbacks` 接口（onChunk + onThinkingStart + onThinkingEnd）
- **状态管理**: `chatStore` 新增 `isThinking` + `thinkingStartTime`
- **UI 组件**: `ThinkingBlock.tsx` — 呼吸渐变动画 + 实时计时 + 思考结束后折叠摘要
- **状态**: 已完成（2026-03-23）

### AD-010: 欢迎语打字机动画
- **方案**: `WelcomeTypewriter.tsx` 组件，三组随机文案 + 逐字打字机输出
- **文案**: "Hello there! Welcome to the Mawen Platform!" / "准备好了，随时开始。" / "我是马文，有什么需要帮忙的吗？"
- **触发时机**: `currentConversationId` 变化时重新随机 + 重启动画
- **动画细节**: 40-70ms/字随机节奏，双行文案第二行延迟 300ms 启动，光标闪烁效果
- **状态**: 已完成（2026-03-23）

### AD-011: 加载态圆球替代假思考块
- **问题**: 后端无条件发送 `[THINKING_START]`，普通模型也会闪现思考块
- **方案**: 移除假思考标记，新建 `LoadingOrb.tsx` 呼吸圆球组件，在 `isStreaming && content===""` 时显示
- **ThinkingBlock 处置**: 保留文件但改为 props 驱动，未来接入真思考模型时重新启用
- **状态**: 已完成（2026-03-24）

### AD-012: Assistant 消息持久化 + 对话标题智能更新
- **问题**: `chat.py` 只保存 user 消息，assistant 回复未入库，切换对话后丢失
- **方案**: `generate()` 内素积完整回复，流结束后 INSERT 到 messages 表；标题为“新对话”时用 user 消息前 20 字更新
- **前端**: 流完成后 `fetchConversations()` 刷新侧边栏
- **状态**: 已完成（2026-03-24）

### AD-013: 附件类型限制
- **方案**: `useExternalStoreRuntime` 中配置 `CompositeAttachmentAdapter`（`SimpleImageAttachmentAdapter` + `SimpleTextAttachmentAdapter`）
- **支持类型**: `image/*` + 文本文件（.md, .txt 等）
- **效果**: Ctrl+V 粘贴、拖拽、文件选择器均自动限制类型
- **状态**: 已完成（2026-03-24）

### AD-014: 双轨兼容流式解析（思考块修复）
- **问题**: 后端只提取 `delta.content`，丢弃 `delta.reasoning_content`，导致推理模型的思考内容和正文全部粘连
- **方案**: 后端 SSE 改为 JSON 格式 `{"type":"thinking"|"text","text":"..."}`，提取 `reasoning_content` 字段；前端 `api.ts` 双回调分发；`ChatRuntimeProvider` 字段级优先 + 标签级 fallback
- **DB 兼容**: 思考内容以 `<think>` 标签包裹存入 DB，历史消息 `parseThinkingFromText` 解析
- **状态**: 已完成（2026-03-24）

### AD-015: 视觉能力判定改为“自动启发式 + 人工覆盖”
- **问题**: 仅靠狭窄的模型名关键词会误判 `grok-4.20-beta` 这类实际支持图片输入的模型
- **方案**: 后端 `chat.py` 使用更完整的视觉模型启发式规则，并在模型配置中新增 `supports_vision` 可选字段，支持 `自动判断 / 强制支持 / 强制不支持`
- **前端**: 管理后台 `/admin/models` 提供视觉能力覆盖开关，管理员可修正自动识别结果
- **边界**: Anthropic 当前仍明确视为不支持图片输入，因为本项目尚未实现其图片消息协议
- **状态**: 已完成（2026-03-24）

### AD-016: 运行时动作与 capability 对齐
- **问题**: `thread.tsx` 无条件暴露用户消息 `Edit` 动作，但 `useExternalStoreRuntime` 当前未实现 `onEdit`
- **方案**: 用户消息操作栏读取 `s.thread.capabilities.edit`，仅在 runtime 明确支持编辑时展示 `Edit` 按钮
- **状态**: 已完成（2026-03-25）

### AD-017: 流式模型失败提示改为“模型级可定位”
- **问题**: `/api/chat` 在流式阶段失败时统一返回“服务暂时不可用”，用户无法判断是当前模型故障还是上传链路故障
- **方案**: `chat.py` 在流式异常分支中返回带模型名的 SSE 错误提示，引导用户稍后重试或切换其他模型
- **状态**: 已完成（2026-03-25）

### AD-018: 纯图片消息在模型侧隐式补最小提示词
- **问题**: 部分视觉模型对“空文本 + 图片”输入兼容性较差，纯图片消息可能失败，而“图片 + 文本”可正常工作
- **方案**: `chat.py` 在将 user message 映射为多模态模型上下文时，若检测到“图片存在且正文为空”，则仅在模型侧补充 `识别图片`；数据库仍保存空正文，前端继续显示纯图片消息
- **状态**: 已完成（2026-03-25）

---

## 五、实现进度

### Phase 1: 基础架构搭建 — ✅ 完成
- [x] 前端项目初始化
- [x] 后端项目搭建（FastAPI + SQLite）
- [x] 认证系统（登录/注册/JWT）
- [x] 数据库表创建（5 表 + 3 索引）
- [x] 前后端联调

### Phase 2: 核心聊天功能 — ✅ 完成
- [x] 流式对话接口（/api/chat + SSE）
- [x] 多模型支持（OpenAI / Anthropic / Custom）
- [x] 前端消息列表 + 流式打字效果
- [x] Composer 输入框 + 发送逻辑
- [x] 对话列表（新建/切换/删除）

### Phase 3: 附件功能 — ✅ 完成
- [x] 附件桥接: `ChatRuntimeProvider.onNew` 提取 image parts → Base64 → `streamChat`
- [x] 附件 UI（预览、上传按钮、拖拽区域）
- [x] 后端附件校验（Base64 大小 + 图片格式）

### Phase 4: 后台管理 — ✅ 完成
- [x] 后端 admin API 完整（模型/提示词/用户 CRUD）
- [x] 前端管理页面: AdminLayout + 模型管理 + 提示词管理 + 用户列表
- [x] 管理员权限守卫 + Sidebar 管理入口

### Phase 5: 完善与优化 — ✅ 完成
- [x] 主题切换修复: toggleTheme 先算新值再 set + hydration 同步
- [x] 对话搜索过滤
- [x] localStorage 持久化
- [x] Toast 通知: sonner 集成，替换 alert/console.error
- [x] 打字指示器动画: 三圆点 bounce 动画（TypingIndicator 组件）
- [x] 视觉能力判定: 自动启发式 + 管理后台人工覆盖

---

## 六、已知问题

### BUG-001: toggleTheme 逻辑错误 — ✅ 已修复（2026-03-23）
- **修复**: 先计算新值再 set；添加 `onFinishHydration` 回调同步 HTML dark class

### BUG-002: 附件未传递到后端 — ✅ 已修复（2026-03-23）
- **修复**: `ChatRuntimeProvider.onNew` 中增加附件提取 + `fileToBase64` 转换逻辑

### BUG-003: get_db 不一致 — ✅ 已修复（2026-03-23）
- **修复**: 新增 `database.py: get_db_dep` async generator，所有 router 统一导入使用

### BUG-004: Runtime does not support reloading messages — ✅ 已修复（2026-03-23）
- **修复**: `ChatRuntimeProvider.tsx` 新增 `onReload` 回调，支持重新生成 assistant 回复

### BUG-005: AsyncCompletions.stream() unexpected keyword 'stream' — ✅ 已修复（2026-03-23）
- **修复**: `llm_service.py` 将 `.stream(... stream=True)` 改为 `.create(stream=True)` 标准流式调用

### BUG-006: Runtime does not support editing — ✅ 已修复（2026-03-25）
- **修复**: `thread.tsx` 对用户消息 `Edit` 动作增加 capability 门禁，runtime 不支持编辑时不再暴露入口

### BUG-007: 流式失败提示过于泛化 — ✅ 已修复（2026-03-25）
- **修复**: `chat.py` 在流式异常时返回带模型名的错误提示，避免将模型故障误判为上传链路故障

### BUG-008: 纯图片消息缺少模型侧最小文本上下文 — ✅ 已修复（2026-03-25）
- **修复**: `chat.py` 在“图片存在且正文为空”时，向模型上下文隐式补充 `识别图片`，避免把纯图片映射为“空文本 + 图片”

> 当前无已知未解决功能故障；外部自定义模型的实际可用性仍取决于上游服务状态。

---

## 七、开发规范

### 变更流程
1. 所有代码变更必须先通过 openspec 提案（`/opsx-propose`）
2. 用户审核通过后才能开始实施
3. 实施完成后更新本文件

### 代码风格
- **前端**: TypeScript 严格模式，组件使用 `FC` 类型，注释使用中文
- **后端**: Python 3.12+，docstring 使用英文，注释使用中文
- **命名**: 代码标识符用英文，UI 文案用中文

### 分支策略
- 当前为单分支开发阶段

---

## 八、环境变量

### 前端
| 变量 | 说明 | 默认值 |
|------|------|--------|
| `NEXT_PUBLIC_API_URL` | 后端 API 地址 | `http://localhost:8000` |

### 后端
| 变量 | 说明 | 默认值 |
|------|------|--------|
| `SECRET_KEY` | JWT 签名密钥 | `change-me-in-production-use-strong-key` |
| `FIRST_ADMIN_USERNAME` | 初始管理员用户名 | 无 |
| `FIRST_ADMIN_PASSWORD` | 初始管理员密码 | 无 |

---

## 九、启动方式

```bash
# 后端（从项目根目录 LLM聊天平台/ 执行，不要 cd 进 backend/）
pip install -r backend/requirements.txt

# Linux / macOS
FIRST_ADMIN_USERNAME=admin FIRST_ADMIN_PASSWORD=admin123 uvicorn backend.main:app --reload

# Windows PowerShell
$env:FIRST_ADMIN_USERNAME="admin"; $env:FIRST_ADMIN_PASSWORD="admin123"; uvicorn backend.main:app --reload

# 前端（从项目根目录执行）
cd frontend
npm install
npm run dev
```

> **注意**: 后端必须从项目根目录（`LLM聊天平台/`）启动，不能从 `backend/` 目录内启动，否则 Python 包导入会报 `ModuleNotFoundError: No module named 'backend'`。

---

*最后更新: 2026-03-25 — fix-runtime-reload-and-stream 补充完成，运行时 Edit 能力门禁、模型级失败提示与纯图片隐式提示词收口*
