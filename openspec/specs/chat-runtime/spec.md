# chat-runtime Specification

## Purpose
TBD - created by archiving change fix-image-delivery-and-confirm-modal. Update Purpose after archive.
## Requirements
### Requirement: 图片附件必须进入模型上下文
用户发送图片附件时，系统 SHALL 在写入消息历史后将图片内容映射为模型可识别的多模态输入结构，而不是仅显示附件 UI。

#### Scenario: 首次发送图片消息
- **WHEN** 用户在对话中附加一张图片并发送消息
- **THEN** 后端保存该 user message 的 `attachments`
- **AND** 发往支持视觉的模型的请求中包含图片内容

#### Scenario: 重生成带图消息
- **WHEN** 用户对一条带图片附件的 user message 执行重新生成
- **THEN** 系统不会重复插入新的 user message
- **AND** 原 user message 上的图片附件仍然保留

### Requirement: 视觉能力判定必须支持自动识别与人工覆盖
系统 SHALL 同时支持基于模型命名规则的视觉能力自动识别，以及管理员在模型配置中对视觉能力进行人工覆盖。

#### Scenario: 自动识别 Grok 4 视觉能力
- **WHEN** 模型 `model_id` 为 `grok-4.20-beta`
- **THEN** 系统将其判定为支持视觉输入

#### Scenario: 管理员强制覆盖视觉能力
- **WHEN** 管理员在模型管理页面将某个模型的视觉能力设置为“强制支持”或“强制不支持”
- **THEN** 运行时优先使用该人工配置

### Requirement: 删除确认必须反映真实删除结果
删除对话的确认交互 SHALL 在请求成功后关闭弹窗，在请求失败时保留弹窗并提示错误。

#### Scenario: 删除成功
- **WHEN** 用户在确认弹窗中点击“确定删除”，且接口返回成功
- **THEN** 弹窗关闭
- **AND** 对话从列表中移除

#### Scenario: 删除失败
- **WHEN** 用户在确认弹窗中点击“确定删除”，且接口返回失败
- **THEN** 弹窗保持打开
- **AND** 用户看到明确错误提示

### Requirement: 运行时只应暴露已实现的消息动作
系统 SHALL 仅在底层 runtime 明确支持某个消息动作时，才在消息操作栏中展示该动作入口。

#### Scenario: Runtime 不支持编辑
- **WHEN** 当前线程 runtime 未提供编辑能力
- **THEN** 用户消息操作栏不显示 `Edit` 按钮
- **AND** 用户不会因为点击未实现能力而触发运行时异常

### Requirement: 流式模型失败提示必须可定位当前模型
系统 SHALL 在流式阶段调用模型失败时，向用户返回包含当前模型名称的错误提示，而不是统一的泛化文案。

#### Scenario: 当前模型在流式阶段不可用
- **WHEN** `/api/chat` 在调用当前模型的流式接口时抛出异常
- **THEN** SSE 错误事件包含失败模型的名称
- **AND** 错误提示引导用户稍后重试或切换其他模型

### Requirement: 纯图片消息必须为模型侧补最小文本提示
系统 SHALL 在用户消息包含图片且可见正文为空时，仅对模型输入上下文补充最小文本提示，以提高纯图片消息的兼容性。

#### Scenario: 用户发送纯图片消息
- **WHEN** 用户发送一条不含可见文字、但至少包含一张图片的消息
- **THEN** 持久化的用户消息正文仍为空
- **AND** 发往模型的多模态 content 首个 text block 为 `识别图片`
- **AND** 该隐式文本不在前端消息列表中显示给用户

