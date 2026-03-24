# Design: 思考块计时器与消息隔离修复

## 架构决策

### 核心原则：消息级思考状态

将思考状态从线程级下沉到消息级，每条 assistant 消息独立维护自己的思考生命周期。

```
┌─────────────────────────────────────────────────┐
│  ChatRuntimeProvider (streamWithThinkingParse)   │
│                                                   │
│  onThinkingChunk 首次触发:                        │
│    → msg.isThinking = true                        │
│    → msg.thinkingStartTime = Date.now()           │
│                                                   │
│  onChunk 首次触发 (且已有 thinking):               │
│    → msg.isThinking = false                       │
│    → msg.thinkingElapsed = now - startTime        │
│                                                   │
│  流结束 (fallback 解析):                           │
│    → msg.isThinking = false                       │
│    → msg.thinkingElapsed = null (不显示计时)       │
│                                                   │
│  流结束 (正常):                                    │
│    → 若 msg.isThinking 仍为 true (纯思考无正文)   │
│    → msg.isThinking = false                       │
│    → msg.thinkingElapsed = now - startTime        │
└─────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────┐
│  thread.tsx (AssistantMessage)                    │
│                                                   │
│  从 chatStore 读取当前消息的:                      │
│    - thinkingContent                              │
│    - isThinking (消息级，非线程级)                  │
│    - thinkingElapsed (冻结值)                      │
│    - thinkingStartTime                            │
│                                                   │
│  传递给 ThinkingBlock                             │
└─────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────┐
│  ThinkingBlock                                    │
│                                                   │
│  isThinking=true:                                 │
│    → 从 thinkingStartTime 实时计时                │
│    → 显示「思考中...」动画                         │
│                                                   │
│  isThinking=false && thinkingElapsed != null:     │
│    → 显示冻结的「已思考 MM:SS」                    │
│                                                   │
│  isThinking=false && thinkingElapsed == null:     │
│    → 历史消息 fallback，显示「已深度思考」无计时   │
└─────────────────────────────────────────────────┘
```

## Message 接口扩展

```typescript
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinkingContent?: string;
  // ── 新增字段 ──
  isThinking?: boolean;          // 当前消息是否处于思考阶段
  thinkingStartTime?: number;    // 思考开始时间戳 (ms)
  thinkingElapsed?: number;      // 思考耗时 (ms)，冻结后不再变化
  attachments?: Attachment[];
  created_at?: string;
}
```

这三个字段是运行时状态，不需要持久化到 localStorage（persist partialize 已排除 messages）。

## streamWithThinkingParse 状态机

```
                    ┌──────────┐
                    │  IDLE    │
                    └────┬─────┘
                         │ 首个 onThinkingChunk
                         ▼
                    ┌──────────┐
                    │ THINKING │  isThinking=true, timer running
                    └────┬─────┘
                         │ 首个 onChunk
                         ▼
                    ┌──────────┐
                    │ CONTENT  │  isThinking=false, elapsed frozen
                    └────┬─────┘
                         │ stream ends
                         ▼
                    ┌──────────┐
                    │  DONE    │
                    └──────────┘

特殊路径：
  - 无 thinking 直接 content → 跳过 THINKING 阶段
  - 纯 thinking 无 content → stream ends 时冻结
  - Track 2 fallback → 流结束后设置，thinkingElapsed=null
```

## ThinkingBlock 计时器重构

当前问题：`useState(0)` + `useEffect` 依赖 `isThinking`，组件重挂载时丢失状态。

修复方案：
- `isThinking=true` 时：用 `thinkingStartTime` 作为基准实时计算 elapsed
- `isThinking=false` 时：直接使用父组件传入的 `thinkingElapsed`（冻结值）
- 不再依赖组件内部 state 跨生命周期保持时间

```typescript
interface ThinkingBlockProps {
  isThinking: boolean;
  thinkingContent: string;
  thinkingStartTime?: number | null;   // 实时计时基准
  thinkingElapsed?: number | null;     // 冻结的最终耗时
}
```

## 关键约束

1. **旧消息不受新消息影响**：每条消息的 `isThinking` 独立，流结束后冻结为 false
2. **计时精度**：使用 `Date.now()` 差值，不依赖 setInterval 累加
3. **历史消息兼容**：从 DB 加载的消息无 `thinkingStartTime`/`thinkingElapsed`，ThinkingBlock 显示「已深度思考」不带计时
4. **persist 安全**：新增字段不进入 localStorage 序列化
