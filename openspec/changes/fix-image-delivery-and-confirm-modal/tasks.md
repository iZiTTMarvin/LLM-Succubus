# Fix Image Delivery and Confirm Modal — Tasks

## 1. 图片链路修复（前端归一化 + 后端映射）

- [ ] 1.1 审计并修复 `ChatRuntimeProvider.tsx` 附件提取逻辑，覆盖 File/dataURL/data_b64 多形态输入
- [ ] 1.2 为附件转换失败增加 fail-fast 与用户提示，避免静默丢失
- [ ] 1.3 在 `chat.py` 中将 attachments 映射进传给 LLM 的消息结构（多模态 content array）
- [ ] 1.4 在不支持图片的模型场景返回明确错误，而非静默忽略

## 2. ConfirmModal 组件建设

- [ ] 2.1 新增可复用 `ConfirmModal` 组件（Radix Dialog + Tailwind）
- [ ] 2.2 实现磨砂遮罩、深色模式、Ghost/危险按钮、ESC/遮罩关闭
- [ ] 2.3 支持异步 `onConfirm` loading，并防止重复触发
- [ ] 2.4 统一 z-index，确保高于侧边栏与聊天区

## 3. 会话删除流程接入

- [ ] 3.1 替换 `Sidebar.tsx` 中的 `window.confirm` 为 `ConfirmModal`
- [ ] 3.2 接入“确认 -> API -> 等待响应 -> 关闭弹窗”的状态流
- [ ] 3.3 删除成功后维持当前会话状态收敛逻辑（删当前会话则清空）

## 4. 验证与回归

- [ ] 4.1 手工验证：粘贴图片、发送后模型收到并响应
- [ ] 4.2 手工验证：删除弹窗在深色/浅色下视觉与交互正确
- [ ] 4.3 手工验证：快速连续点击确认不会触发重复请求
- [ ] 4.4 运行前端 lint/构建与后端基础校验，确认无回归
