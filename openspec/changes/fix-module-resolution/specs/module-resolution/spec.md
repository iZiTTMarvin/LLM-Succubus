## 修复性变更说明

本次变更为纯修复性变更，无新增或修改的功能需求规格。

### 修复目标

修复 `@/contexts/AuthContext` 和 `@/stores/chatStore` 的模块解析错误，恢复应用正常启动。

#### 场景：应用正常启动

- **当** 开发者运行 `npm run dev` 启动前端开发服务器
- **则** 不再出现 "Module not found: Can't resolve '@/contexts/AuthContext'" 错误
- **且** 不再出现 "Module not found: Can't resolve '@/stores/chatStore'" 错误
- **且** 应用正常渲染首页
