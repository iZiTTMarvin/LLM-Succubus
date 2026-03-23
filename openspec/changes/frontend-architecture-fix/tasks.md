## 1. 清理死代码

- [ ] 1.1 删除 `app/api/chat/route.ts`（直连 OpenAI 的脚手架死代码）
- [ ] 1.2 删除 `app/assistant.tsx`（从未渲染的组件 + `window` 全局桥接 hack）
- [ ] 1.3 全局搜索确认无文件引用 `assistant.tsx` 或 `app/api/chat`

## 2. 创建 ChatRuntimeProvider

- [ ] 2.1 查阅 `@assistant-ui/react@0.12.19` 的 `useExternalStoreRuntime` API 文档，确认 adapter 接口
- [ ] 2.2 创建 `components/ChatRuntimeProvider.tsx`，实现：
  - 从 Zustand chatStore 读取 messages、isStreaming 等状态
  - 实现 adapter 的 `messages` 映射（Zustand Message → assistant-ui Message 格式）
  - 实现 adapter 的 `onNew` 回调：调用 `streamChat()` 发送消息、管理 SSE 流
  - 实现 adapter 的 `onCancel` 回调：通过 AbortController 取消流
  - 用 `AssistantRuntimeProvider` 包裹 children
- [ ] 2.3 确保 `ChatRuntimeProvider` 正确处理对话切换（`currentConversationId` 变化时重新加载消息）

## 3. 重构 AppLayout

- [ ] 3.1 移除 `AppLayout.tsx` 中的认证守卫逻辑（`useAuth`、`isLoading` 检查、`router.push('/login')`）
- [ ] 3.2 在 `AppLayout.tsx` 中用 `ChatRuntimeProvider` 包裹 `Thread` 组件
- [ ] 3.3 移除 `AppLayout.tsx` 中对 `Thread` 的直接 import（改为从 `ChatRuntimeProvider` 内部渲染）

## 4. 重构 Composer 发送逻辑

- [ ] 4.1 移除 `thread.tsx` 中 `ComposerAction` 的 `handleSendClick` DOM 操作代码（`document.querySelector`、`window.__chatSendMessage`）
- [ ] 4.2 移除 `ComposerAction` 的 `handleStopClick` 中 `window.__chatStopGeneration` 依赖
- [ ] 4.3 将发送按钮改为使用 `ComposerPrimitive.Send`（通过 runtime 的 `onNew` 回调发送）
- [ ] 4.4 将停止按钮改为使用 `ThreadPrimitive.Cancel`（通过 runtime 的 `onCancel` 回调取消）

## 5. 重构 services/api.ts

- [ ] 5.1 将所有 `require('@/stores/chatStore')` 替换为文件顶部的 `import { useChatStore } from '@/stores/chatStore'`
- [ ] 5.2 将 `getAuthHeaders()` 和各函数中的 `require` 调用改为 `useChatStore.getState()`

## 6. 依赖清理

- [ ] 6.1 从 `package.json` 中移除 `@ai-sdk/openai`（仅被已删除的 `route.ts` 使用）
- [ ] 6.2 运行 `npm install` 更新 lock 文件

## 7. 验证

- [ ] 7.1 运行 `npx next build` 确认零编译错误和零类型错误
- [ ] 7.2 运行 `npm run dev` 启动开发服务器
- [ ] 7.3 访问 `http://localhost:3000` 验证：
  - 未登录用户被正确重定向到 `/login`
  - 登录页面正常渲染
  - 登录后主页正常渲染（无 AuiProvider 错误）
  - Thread 组件正常显示（欢迎界面、Composer 输入框）
- [ ] 7.4 全局搜索确认无残留的 `window.__chat` 引用

## 8. 文档更新

- [ ] 8.1 更新 `AGENTS.md`，记录本次架构修复决策和新的组件层级关系
