# Fix Image Delivery and Confirm Modal — Proposal

## Why

当前存在两个用户可见且影响核心可用性的缺陷：

1. **图片上传链路不完整**：前端可粘贴图片并显示附件，但模型端未稳定收到图片，导致多模态能力名义可用、实际失效。
2. **删除确认体验与可靠性不足**：会话删除仍使用 `window.confirm`，视觉与交互不符合现有 UI 系统，也缺少异步 loading 防重入保护。

这两个问题共同影响「输入可信度」与「危险操作可靠性」，应作为一次一致性变更处理。

## What Changes

### A. 修复图片传输链路（Frontend → API → Backend → LLM）
- 在 `ChatRuntimeProvider` 中重构附件提取逻辑，兼容多种图片 part 形态（File / data URL / URL 字符串 / content image part）。
- 为附件提取增加显式失败处理与用户可见错误提示，避免“附件显示成功但实际未发送”的静默失败。
- 后端保持附件大小/格式校验，同时在传给 LLM 的消息构建阶段补齐图片消息结构，确保模型真正收到图片内容。

### B. 重构删除确认交互为可复用 ConfirmModal
- 新增 `ConfirmModal` 组件（React + Tailwind + Radix Dialog），统一支持：
  - 深色模式
  - 磨砂玻璃遮罩
  - ESC/点击遮罩关闭
  - Ghost「取消」+ Danger「确定」
  - 异步 `confirm` loading（防重复点击）
- 在会话删除逻辑中替换 `window.confirm`。
- 预留统一接入点，后续可复用于 admin 端模型/提示词删除确认。

### C. 层级与状态一致性治理
- 统一 Modal z-index 策略，保证覆盖 Sidebar 与 Thread 主体。
- 删除流程采用受控状态机：`idle -> confirming -> loading -> success|error`，确保 API 请求期间禁止重复提交。

## Scope / Non-goals

### Scope
- 用户端会话删除确认（Sidebar）
- 图片附件发送到模型的关键链路

### Non-goals
- 不在本次变更中全面替换所有 admin 页面 confirm（可在后续批量治理）
- 不扩展新附件类型（仍遵循当前图片/文档边界）

## Impact

### Frontend
- `frontend/components/ChatRuntimeProvider.tsx`
- `frontend/components/layout/Sidebar.tsx`
- `frontend/components/ui/*`（新增可复用 ConfirmModal）
- 可能涉及 `frontend/services/api.ts`（附件请求结构补强）

### Backend
- `backend/routers/chat.py`（附件进入 LLM 消息构建）
- `backend/services/llm_service.py`（如需 provider 级图片消息适配）

## Risks

1. **兼容性风险**：不同 provider 的多模态消息 schema 不同，若统一映射不完整会导致部分模型失败。
2. **状态风险**：删除弹窗异步确认若未正确收口，会出现双提交或 UI 卡死。
3. **可用性风险**：高 z-index 处理不当可能遮挡 tooltip/popover，需定义统一层级约束。
