# Proposal: 修复思考块计时器与消息隔离 Bug

## 变更动机

当前思考块（ThinkingBlock）存在两个严重的用户体验 bug：

### Bug 1：计时器始终显示 00:00，思考块出现晚于正文

**现象**：用户发送消息后，正文内容先出现，思考块随后才渲染，且显示「已思考 00:00」。

**根因**：
1. `thread.tsx` 中 `isThinking` 使用的是 **线程级** `isRunning` 状态，而非消息级的思考阶段状态
2. `ThinkingBlock` 的 `thinkingStartTime` prop 从未被传入（始终 undefined）
3. 当 Track 2 fallback 解析（流结束后从 `<think>` 标签提取）触发时，`thinkingContent` 在 `setIsStreaming(false)` 之前设置，React 批量渲染导致组件首次挂载时 `isThinking` 已为 false，计时器从未启动

### Bug 2：新消息的思考内容污染旧消息的思考块

**现象**：发送第二条消息时，上一条消息的思考块重新开始计时。

**根因**：
- `thread.tsx:210` 使用 `useAuiState((s) => s.thread.isRunning)` — 这是线程级状态
- 当新消息开始流式输出时，**所有** AssistantMessage 组件都收到 `isRunning=true`
- 导致旧消息的 ThinkingBlock 也重新进入「思考中」状态并重启计时器

## 核心设计缺陷

```
当前数据流（错误）：
  thread.isRunning (线程级) ──→ 所有 AssistantMessage.isThinking
                                  ├── 旧消息 ThinkingBlock ← 被污染
                                  └── 新消息 ThinkingBlock

正确数据流：
  message.isThinking (消息级) ──→ 仅当前消息 AssistantMessage.isThinking
  message.thinkingElapsed (冻结) ──→ 旧消息显示固定时间
```

## 影响范围

| 文件 | 变更类型 |
|------|----------|
| `frontend/stores/chatStore.ts` | Message 接口扩展 |
| `frontend/components/ChatRuntimeProvider.tsx` | 流式回调中记录思考时间 |
| `frontend/components/ThinkingBlock.tsx` | 计时器逻辑重写 |
| `frontend/components/thread.tsx` | isThinking 改为消息级 |

## 非目标

- 不改动后端 SSE 协议
- 不改动 `parseThinking.ts` 解析逻辑
- 不改动 `api.ts` 回调接口

## 风险

| 风险 | 缓解 |
|------|------|
| 历史消息加载后无 thinkingElapsed | fallback 解析时设置默认值，不显示计时 |
| 消息级状态增加 store 复杂度 | 仅增加 2 个可选字段，persist 不序列化 |

## 方案选择

| 方案 | 优点 | 缺点 |
|------|------|------|
| A: 消息级 isThinking + thinkingElapsed 字段 | 精确控制，每条消息独立 | 需要在 store 和 provider 中维护 |
| B: ThinkingBlock 内部自行推断状态 | 改动最小 | 无法区分「当前消息在思考」vs「其他消息在思考」 |
| C: 用 ref 在 ThinkingBlock 内部冻结时间 | 不改 store | 组件卸载/重挂载时丢失状态 |

**选择方案 A**：消息级状态是唯一能同时解决两个 bug 的方案。
