# Tasks: 思考块计时器与消息隔离修复

## Task 1: 扩展 Message 接口 — chatStore.ts

- [x] 在 `Message` 接口中新增 `isThinking?: boolean`、`thinkingStartTime?: number`、`thinkingElapsed?: number | null`
- [x] 确认 persist partialize 不包含 messages（已满足，无需改动）

**文件**: `frontend/stores/chatStore.ts`

## Task 2: 重构 streamWithThinkingParse 状态机 — ChatRuntimeProvider.tsx

- [x] 新增局部变量 `thinkingStartTime: number | null` 和 `thinkingPhaseEnded: boolean`
- [x] `onThinkingChunk` 首次触发时：设置 `msg.isThinking = true`、`msg.thinkingStartTime = Date.now()`
- [x] `onChunk` 首次触发时（若已有 thinking）：设置 `msg.isThinking = false`、`msg.thinkingElapsed = Date.now() - thinkingStartTime`
- [x] 流结束时：若 `isThinking` 仍为 true，冻结 elapsed；若 Track 2 fallback 触发，`thinkingElapsed` 设为 null
- [x] 确保 `updateStore()` 同步写入所有新字段

**文件**: `frontend/components/ChatRuntimeProvider.tsx`
**依赖**: Task 1

## Task 3: thread.tsx 改用消息级思考状态

- [x] `AssistantMessage` 中从 `chatStore` 读取 `currentMessage?.isThinking`（替代 `useAuiState((s) => s.thread.isRunning)`）
- [x] 传递 `isThinking`、`thinkingStartTime`、`thinkingElapsed` 给 ThinkingBlock
- [x] LoadingOrb 条件保持使用线程级 `isRunning`（加载态与思考无关）

**文件**: `frontend/components/thread.tsx`
**依赖**: Task 1

## Task 4: 重写 ThinkingBlock 计时器逻辑

- [x] Props 接口更新：`thinkingElapsed?: number | null` 替代内部 elapsed state 作为冻结值
- [x] `isThinking=true` 时：用 `thinkingStartTime` 基准实时计算显示时间（setInterval 仅用于触发重渲染）
- [x] `isThinking=false` 时：若 `thinkingElapsed` 有值则显示冻结时间；若为 null 则显示「已深度思考」不带计时
- [x] 移除对外部 `isThinking` 变化的 elapsed 重置逻辑

**文件**: `frontend/components/ThinkingBlock.tsx`
**依赖**: Task 3
