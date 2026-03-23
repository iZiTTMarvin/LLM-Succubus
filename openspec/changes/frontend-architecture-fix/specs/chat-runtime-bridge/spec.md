## 新增需求

### 需求：ChatRuntimeProvider 组件

系统必须提供 `ChatRuntimeProvider` 组件，使用 `useExternalStoreRuntime` 将 Zustand chatStore 的消息状态桥接到 `@assistant-ui/react` 的 runtime 上下文。

#### 场景：正常渲染聊天界面

- **当** 已认证用户访问主页
- **则** `Thread` 组件在 `AssistantRuntimeProvider` 上下文内正常渲染，不再抛出 "requires an AuiProvider" 错误

#### 场景：发送消息通过 runtime

- **当** 用户在 Composer 中输入文本并点击发送按钮
- **则** runtime 的 `onNew` 回调被触发，调用 FastAPI SSE 流式接口，消息通过 Zustand store 管理

#### 场景：流式响应更新

- **当** FastAPI 后端返回 SSE 流式响应
- **则** 助手消息通过 Zustand store 实时更新，`@assistant-ui/react` 的 UI primitives 正确反映流式内容

#### 场景：停止生成

- **当** 用户点击停止按钮
- **则** 通过 AbortController 取消 SSE 连接，流式传输停止

### 需求：消除死代码和架构冲突

系统必须移除所有与项目架构矛盾的死代码。

#### 场景：删除 `app/api/chat/route.ts`

- **当** 开发者检查项目文件
- **则** 不存在 `app/api/chat/route.ts`（直连 OpenAI 的死代码路由已移除）

#### 场景：删除 `app/assistant.tsx`

- **当** 开发者检查项目文件
- **则** 不存在 `app/assistant.tsx`（从未渲染的组件和 `window` 全局桥接已移除）

#### 场景：Composer 不依赖 DOM 操作或 `window` 全局变量

- **当** 开发者检查 `thread.tsx` 的 `ComposerAction` 组件
- **则** 不存在 `document.querySelector`、`window.__chatSendMessage` 等 hack 代码

### 需求：唯一认证守卫入口

系统必须在且仅在一个位置进行认证检查和重定向。

#### 场景：`page.tsx` 为唯一认证守卫

- **当** 未认证用户访问主页
- **则** `page.tsx` 检测到未认证状态，重定向到 `/login`

#### 场景：`AppLayout` 不包含认证守卫

- **当** `AppLayout` 被渲染
- **则** 它仅负责布局（侧边栏 + 导航 + 聊天区），不执行认证检查或重定向
