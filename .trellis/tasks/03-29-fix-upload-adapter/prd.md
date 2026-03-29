# 修复：上传文件报错 No matching adapter found for file

## Goal
修复前端上传附件时触发的运行时错误：`No matching adapter found for file`，确保用户能够正常添加附件并发送消息。

## Requirements
- 上传附件时不再抛出 `No matching adapter found for file` 异常。
- 至少支持当前产品允许的附件类型（以代码中 UI/后端实际允许的类型为准，优先图片；其他类型按现状补齐）。
- 对不支持的文件类型给出**可理解、可操作**的提示（例如“暂不支持该文件类型”），且不会导致 Composer 崩溃。
- 适配器选择逻辑可扩展：后续新增类型只需新增/注册 adapter，而无需改动多处分支判断。
- 补充最小必要的自动化测试，覆盖：
  - 支持类型：能够匹配到 adapter
  - 不支持类型：给出明确错误/返回结果，而非抛出未捕获异常

## Acceptance Criteria
- [ ] 在本地开发环境中，通过 UI 选择一个受支持的文件后，附件可出现在输入区，且可正常发送。
- [ ] 选择一个明确不受支持的文件类型时，页面不会报错，且用户能看到提示。
- [ ] `pnpm test`（或项目现有测试命令）中与本改动相关的测试通过（若项目暂无测试框架，则至少提供可运行的最小单测/或在现有测试体系中补齐）。

## Technical Notes
- 错误栈来自 `@assistant-ui/core` 的 `CompositeAttachmentAdapter.add`，说明当前组合适配器未找到可处理该 `File` 的具体 adapter。
- 优先在**前端 adapter 注册/匹配**层修复，而不是在调用处吞错；必要时在边界层增加防御式提示，避免未捕获异常影响交互。
- 代码标识符使用英文；注释使用中文。

