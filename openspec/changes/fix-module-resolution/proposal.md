## 为什么

前端项目存在严重的模块解析错误，导致应用完全无法启动。`tsconfig.json` 中 `@/*` 路径别名映射到项目根目录 `./*`，但 `contexts/`、`stores/`、`services/` 目录被错误地放置在 `src/` 子目录下，导致所有 `@/contexts/AuthContext`、`@/stores/chatStore` 等导入全部失败。此问题阻塞了整个前端开发，必须立即修复。

## 变更内容

- 将 `src/contexts/`、`src/stores/`、`src/services/` 三个目录移动到项目根目录（与 `app/`、`components/`、`lib/` 同级）
- 移动后删除空的 `src/` 目录
- 修复 `src/services/api.ts` 中使用 `require('@/stores/chatStore')` 的动态引入路径（移动后路径自动正确）
- 确保所有现有的 `@/contexts/*`、`@/stores/*`、`@/services/*` 导入在移动后正常工作

## 能力

### 新增能力

无新增能力，本次为纯修复性变更。

### 修改的能力

无规格级别的需求变更，仅修复目录结构与路径别名的不匹配问题。

## 影响

- **受影响文件**：
  - `app/layout.tsx` — 导入 `@/contexts/AuthContext`
  - `app/page.tsx` — 导入 `@/contexts/AuthContext`
  - `components/layout/AppLayout.tsx` — 导入 `@/contexts/AuthContext` 和 `@/stores/chatStore`
  - `components/layout/Sidebar.tsx` — 导入 `@/contexts/AuthContext` 和 `@/stores/chatStore`
  - `components/layout/TopNav.tsx` — 导入 `@/stores/chatStore`
  - `src/contexts/AuthContext.tsx` — 导入 `@/stores/chatStore`（移动后变为 `contexts/AuthContext.tsx`）
  - `src/services/api.ts` — 动态 require `@/stores/chatStore`（移动后变为 `services/api.ts`）
- **无 API 变更**：不影响后端接口
- **无依赖变更**：不新增或修改任何 npm 依赖
- **风险**：低风险，纯目录移动操作，导入路径无需修改（因为 `@` 别名映射不变）
