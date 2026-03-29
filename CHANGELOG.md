## 2026-03-29
- **修复**：上传附件时 `No matching adapter found for file` 导致的前端崩溃
  - 仅允许添加受支持的图片类型，并在不支持时给出提示
  - 纠正部分环境下图片 `File.type` 缺失导致 adapter 无法匹配的问题
  - 任务详情已归档至 `.trellis/tasks/03-29-fix-upload-adapter`

- **工程**：修正 `.gitignore` 误忽略 `frontend/lib/`（前端源码目录）
  - 使 `frontend/lib/` 恢复可被 Git 跟踪，避免关键源码“本地可用但无法提交/无法协作”的问题
