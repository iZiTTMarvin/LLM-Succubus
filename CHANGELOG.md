## 2026-03-30（第二轮修复）
- **修复**：AI 回复在切换会话/刷新后仍然丢失（根因修复）
  - 根因：`generate()` async generator 中使用依赖注入的 `db` 连接，但 FastAPI 在路由函数 return 后即清理依赖 → DB 连接已关闭 → 落库静默失败
  - 修复：`generate()` 内部落库操作使用 `get_db()` 独立连接，不再依赖已被清理的注入连接
  - 更新测试以 patch `get_db` 和使用不同 nanoid，消除 UNIQUE 约束冲突

## 2026-03-29
- **修复**：上传附件时 `No matching adapter found for file` 导致的前端崩溃
  - 仅允许添加受支持的图片类型，并在不支持时给出提示
  - 纠正部分环境下图片 `File.type` 缺失导致 adapter 无法匹配的问题
  - 任务详情已归档至 `.trellis/tasks/03-29-fix-upload-adapter`

- **工程**：修正 `.gitignore` 误忽略 `frontend/lib/`（前端源码目录）
  - 使 `frontend/lib/` 恢复可被 Git 跟踪，避免关键源码“本地可用但无法提交/无法协作”的问题

## 2026-03-30
- **修复**：刷新/切换会话导致流式回复未落库，历史消息缺失
  - SSE 连接取消（`CancelledError`）时仍尝试保存已生成的 assistant 内容
  - 补齐文件附件场景下的对话标题与历史重建
  - 任务详情已归档至 `.trellis/tasks/03-29-fix-message-persistence-and-attachment-types`

- **优化**：附件上传支持 `.json/.md/.py`
  - 前端支持图片 + 指定文本文件类型，并在必要时纠正 MIME type 以匹配 adapter
  - 后端新增文件附件校验、大小限制，并将内容注入模型上下文

- **修复**：会话恢复与分支切换回归问题
  - 页面刷新后，若存在已恢复的 `currentConversationId`，主布局会自动拉取该会话历史消息
  - 为 external-store runtime 补齐 `setMessages`，恢复 assistant-ui 的分支切换能力
  - 在无分支切换能力或仅单分支时，不再渲染 `BranchPicker`

- **修复**：不同会话被 assistant-ui 误串联为同一分支树
  - 切换 `currentConversationId` 时立即清空旧消息，避免新会话挂载旧消息快照
  - `ChatRuntimeProvider` 随会话 ID 重建，确保 assistant-ui repository 按会话彻底隔离
  - `fetchMessages` 返回时校验当前会话，阻止快速切换导致旧请求覆盖新会话消息
