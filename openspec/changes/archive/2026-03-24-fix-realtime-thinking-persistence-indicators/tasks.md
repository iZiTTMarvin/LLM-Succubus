# Tasks

## Task 1: onChunk 接入 StreamThinkingParser 实时分流

- [x] 在 `streamWithThinkingParse` 中创建 `StreamThinkingParser` 实例
- [x] `onChunk` 回调中：若 Track 1 未激活，通过 parser.processChunk 分流
- [x] thinkingDelta 非空时设置 isThinking=true 和 thinkingStartTime
- [x] visibleDelta 非空且已有 thinking 时冻结 thinkingElapsed
- [x] 流结束时调用 parser.flush() 处理缓冲区残留
- [x] 移除旧的流结束后 parseThinkingFromText fallback

**文件**: `frontend/components/ChatRuntimeProvider.tsx`

## Task 2: fetchMessages 解析历史消息思考块

- [x] 导入 `parseThinkingFromText`
- [x] 加载消息后遍历 assistant 消息，解析 `<think>` 标签
- [x] 填充 `thinkingContent`，清理 `content` 中的标签

**文件**: `frontend/stores/chatStore.ts`

## Task 3: TypingIndicator/LoadingOrb 改为消息级

- [x] 计算 `isLastMessage` 和 `isCurrentlyStreaming`
- [x] 替换 `AuiIf` 为消息级条件渲染
- [x] LoadingOrb：仅最后一条 + 流式中 + 无内容 + 非思考态
- [x] TypingIndicator：仅最后一条 + 流式中 + 有内容

**文件**: `frontend/components/thread.tsx`
