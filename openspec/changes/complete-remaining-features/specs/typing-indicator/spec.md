# Typing Indicator — Spec

## ADDED Requirements

### Requirement: 打字指示器动画
当 assistant 消息正在流式输出时，系统 SHALL 在消息末尾显示打字指示器动画（bounce 动画的三个圆点）。

#### Scenario: 流式输出中显示指示器
- **WHEN** `isStreaming` 为 true 且 assistant 消息正在接收数据
- **THEN** 在最后一条 assistant 消息内容末尾显示三个圆点 bounce 动画

#### Scenario: 流式完成后隐藏指示器
- **WHEN** 流式输出完成（`isStreaming` 变为 false）
- **THEN** 打字指示器动画消失

### Requirement: 打字指示器样式
打字指示器 SHALL 使用三个圆点，每个圆点有 0.2s 的延迟差，形成波浪式 bounce 效果。动画周期为 1.4s。

#### Scenario: 动画样式正确
- **WHEN** 打字指示器可见
- **THEN** 显示三个灰色圆点，依次上下弹跳，形成波浪效果
