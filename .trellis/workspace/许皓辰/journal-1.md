# Journal - 许皓辰 (Part 1)

> AI development session journal
> Started: 2026-03-29

---

## 2026-03-30
- 修复：SSE 连接取消（刷新/切换会话）导致 assistant 回复未落库，历史消息缺失
- 优化：附件上传支持 `.json/.md/.py`（前端过滤与 MIME 纠正；后端校验与上下文注入）
- 验证：后端 `unittest` 通过；前端 `tsc --noEmit` 通过（本环境下 vitest 依赖 esbuild 子进程，触发 `spawn EPERM` 无法执行）
- 追加修复：external-store runtime 补齐 `setMessages` 支持分支切换；`AppLayout` 在恢复 `currentConversationId` 后自动拉取历史消息；无分支能力时隐藏 `BranchPicker`
- 严重回归修复：切换会话后 assistant-ui 将不同会话误串为多分支树；已通过“切换即清空消息 + runtime 按会话重建 + stale fetch 丢弃”三层措施恢复会话隔离
