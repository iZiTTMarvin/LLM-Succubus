# Complete Remaining Features — Tasks

## 1. 后端修复：统一 get_db + prompt_service 提取

- [x] 1.1 在 `backend/database.py` 中新增 `get_db_dep` async generator（适配 FastAPI Depends），供所有 router 统一使用
- [x] 1.2 修改 `backend/routers/chat.py`：移除内联 `get_db`，改为导入 `database.py` 的 `get_db_dep`
- [x] 1.3 修改 `backend/routers/models.py`：移除内联 `get_db`，改为导入 `database.py` 的 `get_db_dep`
- [x] 1.4 修改 `backend/routers/conversations.py`：移除内联 `get_db`，改为导入 `database.py` 的 `get_db_dep`
- [x] 1.5 创建 `backend/services/prompt_service.py`，从 `chat.py` 中提取系统提示词查询逻辑

## 2. 前端修复：主题切换 bug（BUG-001）

- [x] 2.1 修复 `frontend/stores/chatStore.ts` 中 `toggleTheme`：先计算新值再 set，直接操作 `document.documentElement.classList`
- [x] 2.2 添加 store hydration 后主题同步逻辑：确保页面加载时从 persist 恢复的 theme 正确应用到 HTML

## 3. 前端修复：附件桥接到后端（BUG-002）

- [x] 3.1 修改 `frontend/components/ChatRuntimeProvider.tsx` 的 `onNew`：从 `appendMessage.content` 中提取 image parts，从 `appendMessage.attachments` 中提取文件附件
- [x] 3.2 实现附件 File → Base64 转换工具函数（`fileToBase64`）
- [x] 3.3 将转换后的 Base64 附件数组传递给 `streamChat` 的 `attachments` 参数

## 4. 前端：集成 Toast 通知系统

- [x] 4.1 安装 `sonner` 依赖
- [x] 4.2 在 `frontend/app/layout.tsx` 中添加 `<Toaster />` 组件
- [x] 4.3 替换 `frontend/components/ChatRuntimeProvider.tsx` 中的 `alert()` 为 `toast.error()`
- [x] 4.4 在 `frontend/services/api.ts` 和 `frontend/stores/chatStore.ts` 中的错误处理添加 toast 通知
- [x] 4.5 在 `frontend/components/layout/Sidebar.tsx` 中替换 `confirm()` 为更优雅的确认方式或保留并添加 toast 反馈

## 5. 前端：打字指示器动画

- [x] 5.1 在 `frontend/app/globals.css` 中添加 typing-dot bounce 动画 keyframes
- [x] 5.2 创建 `frontend/components/TypingIndicator.tsx` 组件（三个圆点 bounce 动画）
- [x] 5.3 在 `frontend/components/thread.tsx` 的 `AssistantMessage` 中集成打字指示器（流式输出时显示）

## 6. 前端：管理后台 API 层

- [x] 6.1 创建 `frontend/services/adminApi.ts`：实现 `fetchAdminModels`, `createModel`, `updateModel`, `deleteModel`
- [x] 6.2 在 `adminApi.ts` 中实现 `fetchAdminPrompts`, `createPrompt`, `updatePrompt`, `deletePrompt`
- [x] 6.3 在 `adminApi.ts` 中实现 `fetchUsers`

## 7. 前端：管理后台页面

- [x] 7.1 创建 `frontend/app/admin/layout.tsx`（AdminLayout：管理员权限守卫 + 侧边导航 + 返回主页按钮）
- [x] 7.2 创建 `frontend/app/admin/page.tsx`（重定向到 `/admin/models`）
- [x] 7.3 创建 `frontend/app/admin/models/page.tsx`（模型管理：列表表格 + 新增/编辑 Dialog + 删除确认）
- [x] 7.4 创建 `frontend/app/admin/prompts/page.tsx`（提示词管理：列表表格 + 新增/编辑 Dialog + 删除确认）
- [x] 7.5 创建 `frontend/app/admin/users/page.tsx`（用户列表：只读表格）
- [x] 7.6 在 `frontend/components/layout/Sidebar.tsx` 底部为 admin 用户添加"管理后台"入口链接

## 8. 验证与文档

- [x] 8.1 验证后端启动正常（所有 router 的 get_db 统一后无报错）
- [x] 8.2 验证前端编译通过（`npm run build` 无错误）
- [x] 8.3 更新 `AGENTS.md`：标记 Phase 3-5 为已完成，记录新增的架构决策
