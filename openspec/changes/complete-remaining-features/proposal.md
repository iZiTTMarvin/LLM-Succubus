# Complete Remaining Features — Proposal

## Why

Chat Marvin 项目已完成 Phase 1-2 的基础架构和核心聊天功能，但 Phase 3（附件桥接）、Phase 4（前端管理后台）、Phase 5（主题修复、Toast 通知、打字指示器）仍有关键缺失项。这些缺失直接影响产品可用性：管理员无法通过前端管理模型和提示词，附件上传功能虽有 UI 但数据未传递到后端，主题切换存在 bug。需要一次性补齐所有规划中但未完成的功能。

## What Changes

### Phase 3 — 附件桥接修复
- 修复 `ChatRuntimeProvider.onNew` 中附件提取逻辑，将 assistant-ui 附件转换为 Base64 传递给 `streamChat`
- 确保 Ctrl+V 粘贴和拖拽上传的文件能正确到达后端

### Phase 4 — 前端管理后台
- 新增 `/admin` 路由及管理后台布局（AdminLayout）
- 实现模型管理页面（列表、新增、编辑、删除）
- 实现提示词管理页面（列表、新增、编辑、删除）
- 实现用户管理页面（列表查看）
- 管理员权限守卫（非 admin 用户重定向）

### Phase 5 — 完善与优化
- 修复 `toggleTheme` 逻辑 bug（BUG-001）
- 集成 sonner toast 通知系统，替换 `alert` / `console.error`
- 实现打字指示器 bounce 动画
- 统一后端 `get_db` 依赖（BUG-003），消除硬编码路径

### 后端补充
- 新增 `services/prompt_service.py`（从 chat.py 中提取提示词注入逻辑）
- 统一所有 router 使用 `database.py` 中的 `get_db`

## Capabilities

### New Capabilities
- `admin-dashboard`: 前端管理后台页面（模型 CRUD、提示词 CRUD、用户列表），含管理员权限守卫和 AdminLayout 布局
- `toast-notification`: 全局 Toast 通知系统，替换现有 alert/console.error 为 sonner toast
- `typing-indicator`: 打字指示器 bounce 动画，在 assistant 消息流式输出时显示

### Modified Capabilities
<!-- 无现有 spec 需要修改 -->

## Impact

### 前端
- **新增文件**: `app/admin/` 目录（layout + 3 个页面）、toast 组件
- **修改文件**: `ChatRuntimeProvider.tsx`（附件桥接）、`chatStore.ts`（toggleTheme 修复）、`layout.tsx`（添加 Toaster）
- **新增依赖**: `sonner`（toast 库）

### 后端
- **新增文件**: `services/prompt_service.py`
- **修改文件**: `routers/chat.py`、`routers/models.py`、`routers/conversations.py`（统一 get_db）

### API
- 无新 API 端点，仅消费已有的 `/api/admin/*` 接口
