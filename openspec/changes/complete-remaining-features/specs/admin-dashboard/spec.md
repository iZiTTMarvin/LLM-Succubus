# Admin Dashboard — Spec

## ADDED Requirements

### Requirement: 管理员权限守卫
管理后台页面 SHALL 仅允许 role 为 `admin` 的用户访问。非管理员用户访问 `/admin/*` 路由时 MUST 重定向到主页 `/`。

#### Scenario: 管理员访问管理后台
- **WHEN** role 为 `admin` 的用户访问 `/admin/models`
- **THEN** 正常显示模型管理页面

#### Scenario: 普通用户访问管理后台
- **WHEN** role 为 `user` 的用户访问 `/admin/models`
- **THEN** 重定向到 `/`

#### Scenario: 未登录用户访问管理后台
- **WHEN** 未认证用户访问 `/admin/*`
- **THEN** 重定向到 `/login`

### Requirement: 管理后台布局
管理后台 SHALL 使用独立的 AdminLayout，包含侧边导航栏（模型管理、提示词管理、用户管理）和顶部导航（返回主页按钮、当前用户信息）。

#### Scenario: AdminLayout 渲染
- **WHEN** 管理员访问管理后台任意页面
- **THEN** 显示左侧导航栏，包含"模型管理"、"提示词管理"、"用户管理"三个导航链接，当前页面链接高亮

### Requirement: 模型管理 CRUD
管理员 SHALL 能够查看所有模型列表、新增模型、编辑模型配置、删除（禁用）模型。

#### Scenario: 查看模型列表
- **WHEN** 管理员访问 `/admin/models`
- **THEN** 显示所有模型的表格，包含名称、Provider、API URL、Model ID、启用状态、操作按钮

#### Scenario: 新增模型
- **WHEN** 管理员点击"新增模型"按钮，填写表单（名称、provider、api_url、api_key、model_id）并提交
- **THEN** 调用 `POST /api/admin/models`，成功后刷新列表并显示成功 toast

#### Scenario: 编辑模型
- **WHEN** 管理员点击某模型的"编辑"按钮，修改表单字段并提交
- **THEN** 调用 `PUT /api/admin/models/{id}`，成功后刷新列表并显示成功 toast

#### Scenario: 删除模型
- **WHEN** 管理员点击某模型的"删除"按钮并确认
- **THEN** 调用 `DELETE /api/admin/models/{id}`，成功后从列表中移除并显示成功 toast

### Requirement: 提示词管理 CRUD
管理员 SHALL 能够查看所有提示词列表、新增提示词（关联模型）、编辑提示词内容、删除（禁用）提示词。

#### Scenario: 查看提示词列表
- **WHEN** 管理员访问 `/admin/prompts`
- **THEN** 显示所有提示词的表格，包含名称、关联模型、系统提示词预览、启用状态、操作按钮

#### Scenario: 新增提示词
- **WHEN** 管理员点击"新增提示词"按钮，填写表单（名称、关联模型、系统提示词内容）并提交
- **THEN** 调用 `POST /api/admin/prompts`，成功后刷新列表并显示成功 toast

#### Scenario: 编辑提示词
- **WHEN** 管理员点击某提示词的"编辑"按钮，修改内容并提交
- **THEN** 调用 `PUT /api/admin/prompts/{id}`，成功后刷新列表并显示成功 toast

#### Scenario: 删除提示词
- **WHEN** 管理员点击某提示词的"删除"按钮并确认
- **THEN** 调用 `DELETE /api/admin/prompts/{id}`，成功后从列表中移除并显示成功 toast

### Requirement: 用户管理列表
管理员 SHALL 能够查看所有用户列表（只读），包含用户名、角色、注册时间、状态。

#### Scenario: 查看用户列表
- **WHEN** 管理员访问 `/admin/users`
- **THEN** 显示所有用户的表格，包含用户名、角色、注册时间、是否已删除
