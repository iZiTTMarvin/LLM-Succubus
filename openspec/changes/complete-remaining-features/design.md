# Complete Remaining Features — Design

## Context

Chat Marvin 项目已完成核心聊天功能（Phase 1-2），但以下关键功能缺失：

1. **附件桥接断裂** — `ChatRuntimeProvider.onNew` 中 assistant-ui 附件未被提取和转换为 Base64，导致用户上传的文件/图片永远不会到达后端
2. **前端管理后台空白** — 后端 admin API 完整就绪，但没有任何前端管理页面
3. **主题切换 bug** — `toggleTheme` 先 `set` 再 `get` 取到旧值，`html` 的 `dark` class 未正确同步
4. **缺少 toast 通知** — 全部错误提示使用 `alert` 或 `console.error`
5. **后端 get_db 不一致** — 多个 router 内联了硬编码路径的 `get_db`

现有技术栈：Next.js 16 + @assistant-ui/react v0.12 + Zustand v5 + TailwindCSS 4 + shadcn/ui + FastAPI + aiosqlite。

## Goals / Non-Goals

**Goals:**
- 补齐项目规划中 Phase 3-5 的所有缺失功能
- 修复已知的 3 个 bug（BUG-001 ~ BUG-003）
- 保持与现有架构的一致性（assistant-ui Primitives、Zustand persist、shadcn/ui 组件）
- 代码可维护、无重复逻辑

**Non-Goals:**
- 不做移动端适配（当前仅桌面端）
- 不做国际化（保持中文 UI）
- 不做 API 密钥加密存储（后续安全迭代）
- 不做用户禁用/软删除操作的前端界面（仅查看列表）

## Decisions

### D-001: 管理后台路由结构
- **方案**: 使用 Next.js App Router 的 `app/admin/` 目录，配合独立 `layout.tsx` 作为 AdminLayout
- **替代方案**: 在主页中用 Tab/Dialog 实现管理功能 → 拒绝，因为管理功能复杂度高，需要独立页面
- **路由设计**:
  - `/admin` — 管理后台首页（重定向到模型管理）
  - `/admin/models` — 模型管理（CRUD 表格）
  - `/admin/prompts` — 提示词管理（CRUD 表格）
  - `/admin/users` — 用户列表（只读）

### D-002: 管理后台权限守卫
- **方案**: 在 `app/admin/layout.tsx` 中检查 `user.role === 'admin'`，非管理员重定向到主页
- **依赖**: 复用 `AuthContext` 中的 `user` 对象

### D-003: 附件桥接方案
- **方案**: 在 `ChatRuntimeProvider.onNew` 中提取 `appendMessage.content` 中的 image parts 和 `appendMessage.attachments`，使用 FileReader 将 File 对象转为 Base64，然后传给 `streamChat`
- **关键**: assistant-ui 的 `AppendMessage` 中附件信息在 `content` 数组中（type: "image"），以及可能的 `attachments` 属性中

### D-004: Toast 通知方案
- **方案**: 使用 `sonner` 库（shadcn/ui 官方推荐的 toast 方案）
- **替代方案**: shadcn/ui 内置 toast → 拒绝，sonner 更轻量且 API 更简洁
- **集成**: 在 `layout.tsx` 中添加 `<Toaster />`，在 api.ts 和 chatStore.ts 中将 alert/console.error 替换为 `toast.error()`

### D-005: 主题切换修复
- **方案**: `toggleTheme` 直接计算新主题值而非先 set 再 get，同时在 zustand persist 的 `onRehydrate` 中同步 `html` 的 `dark` class
- **修复点**:
  1. `toggleTheme`: `const newTheme = state.theme === 'dark' ? 'light' : 'dark'; set({ theme: newTheme }); document.documentElement.classList.toggle('dark', newTheme === 'dark');`
  2. 页面加载时从 persist 恢复主题：在 store 创建后添加 subscribe 监听

### D-006: 统一后端 get_db
- **方案**: 所有 router 导入 `database.py` 的 `get_db`，移除各 router 中内联的 `get_db`
- **影响文件**: `routers/chat.py`, `routers/models.py`, `routers/conversations.py`
- **注意**: `database.py` 的 `get_db` 是 async context manager，但 FastAPI Depends 需要 async generator。需要新增一个 `get_db_dep` async generator 包装器

### D-007: 管理后台 API 调用层
- **方案**: 在 `frontend/services/adminApi.ts` 中新增管理后台专用 API 函数
- **函数**: `fetchAdminModels`, `createModel`, `updateModel`, `deleteModel`, `fetchAdminPrompts`, `createPrompt`, `updatePrompt`, `deletePrompt`, `fetchUsers`

## Risks / Trade-offs

| 风险 | 缓解措施 |
|------|---------|
| assistant-ui v0.12 附件 API 可能与预期不同 | 先查阅 assistant-ui 源码确认 AppendMessage 附件结构 |
| sonner 与 Next.js 16 兼容性 | sonner 官方支持 Next.js，且 shadcn/ui 有集成方案 |
| 管理后台无分页可能在数据量大时性能差 | 当前为初始版本，数据量小，后续可加分页 |
| `get_db` 统一可能影响现有功能 | 逐个 router 修改，每改一个验证一次 |
