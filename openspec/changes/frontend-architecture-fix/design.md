## 背景

Chat Marvin 前端基于 Next.js 16 + `@assistant-ui/react` 构建。项目由 AI 辅助生成，产生了两套**互不兼容的聊天系统**并存的架构问题：

- **系统 A**（`@assistant-ui/react`）：提供完整的聊天 UI primitives（`ThreadPrimitive`、`ComposerPrimitive`、`MessagePrimitive` 等），要求通过 `AssistantRuntimeProvider` 注入 runtime 上下文
- **系统 B**（自建）：Zustand store 管理消息状态 + 手动 SSE 流连接 FastAPI 后端 + `window` 全局对象桥接

当前状态：系统 A 的 UI 组件在渲染，但没有 Provider → 立即崩溃。系统 B 的核心逻辑（`assistant.tsx`）不在渲染树中 → 永远不执行。

**现有文件依赖关系：**
```
layout.tsx (AuthProvider)
  └── page.tsx (认证守卫)
        └── AppLayout.tsx (认证守卫[重复] + 布局)
              ├── Sidebar.tsx (useChatStore + useAuth)
              ├── TopNav.tsx (useChatStore)
              └── Thread (thread.tsx) ← 崩溃！缺少 AuiProvider
                    └── ComposerAction → window.__chatSendMessage ← 永远 undefined

assistant.tsx (从未渲染，设置 window.__chatSendMessage)
app/api/chat/route.ts (死代码，直连 OpenAI)
```

## 目标 / 非目标

**目标：**
- 消除 `AuiProvider` 缺失导致的运行时崩溃
- 统一消息状态管理：Zustand store 作为数据源，通过 `useExternalStoreRuntime` 桥接给 `@assistant-ui/react`
- 保留 `@assistant-ui/react` 的 UI primitives（thread.tsx 等已有大量 UI 代码）
- 保持直连 FastAPI 后端的 SSE 流式通信架构
- 删除所有死代码和 hack 代码
- 确保 Composer 发送/停止功能正常工作

**非目标：**
- 不重新设计后端 API
- 不修改登录/注册页面
- 不修改 Zustand store 的认证/对话/模型管理逻辑
- 不添加新功能

## 决策

### 决策 1：使用 `useExternalStoreRuntime` 桥接 Zustand → assistant-ui

**选择：** 创建 `ChatRuntimeProvider` 组件，使用 `@assistant-ui/react` 的 `useExternalStoreRuntime`，将 Zustand store 中的消息数据适配为 assistant-ui 的 runtime 接口。

**理由：**
- 项目已有大量基于 assistant-ui primitives 的 UI 代码（`thread.tsx` 396 行、`attachment.tsx` 224 行、`markdown-text.tsx` 244 行、`tool-fallback.tsx` 325 行）——重写代价极大
- 项目设计文档明确选择了 `useExternalStoreRuntime` 方案
- Zustand store 的认证/对话管理逻辑完善，不应废弃
- `useExternalStoreRuntime` 允许完全控制消息状态和流式行为

**否决的替代方案：**
1. **使用 `useChatRuntime` + Next.js API route 代理**：需要重写整个后端通信层，且 Next.js API route 代理增加延迟
2. **废弃 `@assistant-ui/react`，手写聊天 UI**：丢弃 ~1200 行已有 UI 代码，重复造轮子
3. **同时保留两套系统**：架构混乱的根源，必须消除

### 决策 2：`ChatRuntimeProvider` 放在 `AppLayout` 内部

**选择：** 在 `AppLayout.tsx` 内部、`Thread` 的直接父级包裹 `ChatRuntimeProvider`。

**理由：**
- Runtime 仅在已认证且有聊天 UI 时需要
- 不应在 `layout.tsx`（Server Component）中包裹客户端 runtime
- `Sidebar` 和 `TopNav` 不依赖 assistant-ui runtime，仅用 Zustand store

### 决策 3：删除 `app/api/chat/route.ts`

**选择：** 彻底删除。

**理由：** 该文件使用 `@ai-sdk/openai` 直连 OpenAI `gpt-5-nano`，是 assistant-ui 脚手架默认代码。项目架构为前端直连 FastAPI 后端，此文件是死代码且会误导。

### 决策 4：删除 `app/assistant.tsx` 和 `window` 全局桥接

**选择：** 彻底删除 `assistant.tsx`，移除 `thread.tsx` 中 `ComposerAction` 的 DOM 操作和 `window` 全局依赖。

**理由：**
- `assistant.tsx` 从未被渲染，是无效代码
- `window` 全局对象桥接是极度脆弱的反模式
- assistant-ui 的 `ComposerPrimitive.Send` 通过 runtime 直接发送消息，是正确的方式

### 决策 5：Composer 发送逻辑迁移到 runtime 的 `onNew` 回调

**选择：** 在 `useExternalStoreRuntime` 的 adapter 中实现 `onNew` 回调，处理消息发送 → SSE 流 → 状态更新的完整流程。`ComposerPrimitive.Send` 自动触发此回调。

**理由：** 这是 `@assistant-ui/react` 的标准消息发送机制，消除了所有 DOM hack。

## 风险 / 权衡

| 风险 | 缓解措施 |
|------|----------|
| `useExternalStoreRuntime` 的 adapter 接口可能与当前 `@assistant-ui/react@0.12.19` 不完全匹配 | 查阅官方文档和源码确认 adapter 接口；必要时降级或调整 |
| 消息格式转换（Zustand Message → assistant-ui Message）可能丢失字段 | 编写精确的 adapter，保留 attachments、created_at 等字段 |
| `ComposerPrimitive.Send` 的交互行为可能与自定义发送按钮不一致 | 测试验证，必要时自定义 Send 按钮但仍通过 runtime 发送 |
| 删除文件可能遗漏引用 | 全局搜索确认无残留引用 |
