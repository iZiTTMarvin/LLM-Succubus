## 为什么

前端项目存在**严重的架构冲突和多个致命错误**，导致应用无法正常运行。经全面审查发现以下核心问题：

1. **`@assistant-ui/react` 缺少必需的 Provider 包裹**（当前报错的直接原因）：`Thread` 组件使用了 `useAuiState`、`AuiIf`、`ThreadPrimitive` 等，这些全部要求在 `AssistantRuntimeProvider`（或 `AuiProvider`）内部渲染，但整个应用中**没有任何地方提供该 Provider**。

2. **两套互相冲突的聊天系统并存**：
   - **系统 A**：`@assistant-ui/react` 原生 primitives（`thread.tsx`、`attachment.tsx`、`markdown-text.tsx`、`tool-fallback.tsx`）—— 需要 assistant-ui 自有的 runtime 管理消息状态
   - **系统 B**：自建 Zustand store（`chatStore.ts`）+ 手动 SSE 流式传输（`services/api.ts`）+ `assistant.tsx` 通过 `window` 全局对象桥接
   - 两套系统各自管理消息状态，无法协调工作

3. **`assistant.tsx` 组件从未被渲染**：`page.tsx` → `AppLayout` → `Thread`，`Assistant` 组件不在渲染树中，因此 `window.__chatSendMessage` 永远不会被注册，`ComposerAction` 中的发送按钮**永远无法工作**。

4. **死代码 API 路由**：`app/api/chat/route.ts` 使用 `@ai-sdk/openai` 直连 `gpt-5-nano`，是 assistant-ui 脚手架的默认代码，与项目通过 FastAPI 后端路由的架构**完全矛盾**。

5. **`services/api.ts` 使用 `require()` 代替 `import`**：在 ESM 环境中使用 `require('@/stores/chatStore')` 是反模式，可能导致运行时错误。

6. **重复的认证守卫逻辑**：`page.tsx` 和 `AppLayout.tsx` 都各自检查 `isAuthenticated` 并重定向，逻辑冗余。

## 变更内容

### 核心修复

- **删除 `app/api/chat/route.ts`**：移除与项目架构冲突的死代码 API 路由
- **删除 `app/assistant.tsx`**：移除从未渲染的组件和 `window` 全局对象桥接 hack
- **引入 `AssistantRuntimeProvider` + `useExternalStoreRuntime`**：将 Zustand store 的消息状态桥接到 `@assistant-ui/react` 的 runtime，使所有 primitives 正常工作
- **创建 `ChatRuntimeProvider` 组件**：封装 runtime 初始化逻辑，包裹 `Thread` 组件
- **重构 `services/api.ts`**：将 `require()` 替换为静态 `import`，消除 ESM 反模式
- **消除重复认证守卫**：仅在 `page.tsx` 层做认证检查，`AppLayout` 纯做布局

### 清理

- 移除 `@ai-sdk/openai` 依赖（不再需要）
- 移除 `thread.tsx` 中 `ComposerAction` 的 DOM 操作和 `window` 全局变量依赖
- 确保 `Composer` 的发送/取消通过 assistant-ui 的 runtime 正确工作

## 能力

### 新增能力

- `chat-runtime-bridge`：通过 `useExternalStoreRuntime` 将 Zustand store 桥接到 `@assistant-ui/react` 的 runtime，统一消息状态管理

### 修改的能力

无已有规格级别的需求变更。

## 影响

- **删除的文件**：`app/api/chat/route.ts`、`app/assistant.tsx`
- **新增的文件**：`components/ChatRuntimeProvider.tsx`（runtime 桥接组件）
- **重构的文件**：
  - `components/layout/AppLayout.tsx` — 使用 `ChatRuntimeProvider` 包裹 `Thread`，移除认证守卫
  - `components/thread.tsx` — `ComposerAction` 移除 DOM 操作，改用 runtime 的 `ComposerPrimitive.Send`
  - `services/api.ts` — `require()` → `import`
  - `app/page.tsx` — 保留为唯一认证守卫入口
- **依赖变更**：可移除 `@ai-sdk/openai`（仅被死代码使用）
- **无后端 API 变更**
- **风险**：中等 — `useExternalStoreRuntime` 的 adapter 需要精确匹配 `@assistant-ui/react` 的接口契约
