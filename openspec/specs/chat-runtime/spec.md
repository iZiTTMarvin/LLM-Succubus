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

