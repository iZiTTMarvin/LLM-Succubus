## 1. 后端 SSE 协议升级

- [x] 1.1 修改 `backend/services/llm_service.py`：OpenAI/Custom provider 提取 `delta.reasoning_content` 字段，发送 JSON 格式 SSE 事件 `{"type":"thinking"|"text","text":"..."}`
- [x] 1.2 修改 `backend/routers/chat.py`：`generate()` 函数适配新 JSON SSE 格式，分别累积 `reasoning_content` 和 `content`，保存时用 `<think>` 标签包裹思考内容写入 DB

## 2. 前端 API 层重构

- [x] 2.1 修改 `frontend/services/api.ts`：`StreamChatCallbacks` 增加 `onThinkingChunk` 回调，SSE 解析逻辑改为 JSON 解析 + 纯文本 fallback
- [x] 2.2 修改 `frontend/lib/parseThinking.ts`：保留 `StreamThinkingParser` 和 `parseThinkingFromText`，确保标签级 fallback 逻辑正确（已验证通过，无需大改）

## 3. 前端桥接层重构

- [x] 3.1 重写 `frontend/components/ChatRuntimeProvider.tsx`：移除 `StreamThinkingParser` 直接调用，改为消费 `onChunk` / `onThinkingChunk` 双回调；当整个流结束且无 thinking 事件时，对 content 执行标签级 fallback 解析
- [x] 3.2 移除 `frontend/components/thread.tsx` 中的调试 console.log 日志

## 4. 验证与清理

- [x] 4.1 端到端测试：使用支持 `reasoning_content` 的模型（DeepSeek R1 / Grok）验证字段级分离
- [x] 4.2 端到端测试：使用在正文中输出 `<think>` 标签的模型验证标签级 fallback
- [x] 4.3 清理临时文件：删除 `FIX_THINKING_BLOCK_BUG.md`、`THINKING_BLOCK_IMPLEMENTATION.md` 等调试文档
