# Toast Notification — Spec

## ADDED Requirements

### Requirement: 全局 Toast 通知组件
系统 SHALL 提供全局 Toast 通知功能，支持 success、error、info 三种类型，自动消失（3-5 秒），显示在页面右上角。

#### Scenario: 成功操作 toast
- **WHEN** 用户完成一个操作（如创建对话、删除对话、保存模型配置）
- **THEN** 显示绿色成功 toast，3 秒后自动消失

#### Scenario: 错误操作 toast
- **WHEN** API 请求失败或发生业务错误
- **THEN** 显示红色错误 toast，展示错误信息，5 秒后自动消失

#### Scenario: Token 过期 toast
- **WHEN** API 返回 401 状态码
- **THEN** 显示错误 toast "登录已过期，请重新登录"，然后跳转到登录页

### Requirement: 替换现有 alert/console.error
所有现有的 `alert()` 调用和用户可见的 `console.error()` MUST 替换为 toast 通知。

#### Scenario: ChatRuntimeProvider 错误提示
- **WHEN** `ChatRuntimeProvider.onNew` 中模型未选择
- **THEN** 显示 toast.error("请先选择一个模型") 而非 alert()

#### Scenario: API 层错误提示
- **WHEN** streamChat 或其他 API 调用失败
- **THEN** 使用 toast.error() 展示错误信息而非仅 console.error()
