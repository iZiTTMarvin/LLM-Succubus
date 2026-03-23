# Chat Marvin — 项目规划

> **One Interface, Infinite Intelligence.**

---

## 一、项目概述

### 1.1 项目简介

Chat Marvin 是一个类 ChatGPT 聊天平台，高度还原官方聊天体验，支持多模型动态切换、图片/文件上传（Ctrl+V 粘贴、拖拽上传），以及独立后台管理系统用于配置模型 API 和系统提示词。

### 1.2 技术栈

| 层级 | 技术选型 | 说明 |
|------|---------|------|
| 前端框架 | Vite + React + TypeScript | 官方脚手架 `npx assistant-ui create` 初始化 |
| UI 组件库 | @assistant-ui/react | 官方 React 聊天组件库 |
| 状态管理 | Zustand | 轻量状态管理，localStorage 持久化 |
| 后端框架 | FastAPI (Python) | 高性能 ASGI，支持 SSE 流式响应 |
| 数据库 | SQLite | 零依赖，SQLite 3 |
| 认证 | JWT (HS256) | 用户登录 / Token 鉴权 |
| 附件处理 | Base64 | 前端直接编码，随请求体发送 ≤5MB |

### 1.3 核心特性

- **流式响应**：SSE 实时打字效果，OpenAI 兼容格式
- **多模型支持**：管理员配置后，前端实时发现，无需前端更新
- **提示词注入**：管理员配置系统提示词，用户无感知
- **图片/文件上传**：Ctrl+V 粘贴、拖拽上传，≤5MB 限制
- **对话管理**：新建、删除、切换、搜索过滤
- **深色主题**：默认深色，支持浅色切换
- **状态持久化**：localStorage 保存对话，刷新不丢失
- **私有对话**：多用户数据隔离，用户间不可见

---

## 二、系统架构

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────────────────┐
│                          前端 (Vite + React)                         │
│  ┌────────────────┐  ┌────────────────────────────────────────────┐ │
│  │  Sidebar       │  │              Main Chat Area                │ │
│  │  - 对话列表     │  │  ┌────────────────────────────────────────┐ │ │
│  │  - 搜索过滤     │  │  │         Message List (流式)           │ │ │
│  │  - 新建/删除    │  │  │  - User Bubble (右对齐)               │ │ │
│  │  - 模型选择     │  │  │  - Assistant Bubble (左对齐)          │ │ │
│  │                │  │  │  - Typing Indicator (打字指示器)      │ │ │
│  └────────────────┘  │  └────────────────────────────────────────┘ │ │
│                       │  ┌────────────────────────────────────────┐ │ │
│                       │  │         Composer (输入框)               │ │ │
│                       │  │  - Ctrl+V 图片上传 (Base64 ≤5MB)       │ │ │
│                       │  │  - 拖拽文件上传                        │ │ │
│                       │  │  - 模型选择下拉                        │ │ │
│                       │  └────────────────────────────────────────┘ │ │
│  ┌───────────────────────────────────────────────────────────────┐ │
│  │  Zustand Store  │  localStorage 持久化  │  JWT Token         │ │
│  └───────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────┬──────────────────────────────────┘ │
                                  │ HTTP + SSE (流式)                  │
                                  ▼                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                          FastAPI 后端                                 │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────────────┐  │
│  │  /api/auth/*   │  │  /api/chat    │  │  /api/admin/*          │  │
│  │  - 登录/注册    │  │  - POST 流式   │  │  - 管理员认证           │  │
│  │  - Token 颁发   │  │  - 多模型路由   │  │  - 模型 CRUD            │  │
│  └────────────────┘  │  - Base64 转发  │  │  - 提示词 CRUD          │  │
│                       └────────────────┘  └────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                     SQLite 数据库                              │   │
│  │  users | models | prompts | conversations | messages         │   │
│  └──────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────┘
```

### 2.2 前端项目结构

```
frontend/
├── src/
│   ├── components/              # 页面级组件
│   │   ├── ChatWindow/
│   │   │   ├── MessageList.tsx     # 消息列表容器
│   │   │   ├── MessageBubble.tsx   # 单条消息气泡
│   │   │   ├── Composer.tsx        # 输入框 + 附件
│   │   │   └── TypingIndicator.tsx  # 打字指示器
│   │   ├── Sidebar/
│   │   │   ├── ConversationList.tsx
│   │   │   ├── ConversationItem.tsx
│   │   │   ├── SearchFilter.tsx
│   │   │   └── ModelSelector.tsx
│   │   ├── Layout/
│   │   │   ├── AppLayout.tsx
│   │   │   └── TopNav.tsx
│   │   └── ui/                   # shadcn/ui 基础组件
│   ├── hooks/                    # 业务逻辑 hooks
│   │   ├── useConversations.ts   # 对话列表管理
│   │   ├── useMessages.ts        # 消息列表管理
│   │   ├── useStreamChat.ts      # 流式对话核心逻辑
│   │   └── useFileUpload.ts      # 粘贴/拖拽文件处理
│   ├── services/                 # API 调用层
│   │   ├── chatApi.ts
│   │   ├── authApi.ts
│   │   └── modelApi.ts
│   ├── stores/                   # Zustand 状态管理
│   │   └── chatStore.ts
│   ├── types/                    # TypeScript 类型定义
│   │   └── index.ts
│   └── App.tsx
├── package.json
└── vite.config.ts
```

### 2.3 后端项目结构

```
backend/
├── main.py                    # FastAPI 入口，路由注册，中间件
├── database.py                # SQLite 连接，数据库初始化
├── models.py                  # Pydantic 请求/响应模型
├── routers/
│   ├── __init__.py
│   ├── auth.py               # /api/auth/* 登录/注册/Token
│   ├── chat.py               # /api/chat 流式对话
│   ├── models.py             # /api/models 模型列表
│   ├── conversations.py     # /api/conversations CRUD
│   └── admin.py              # /api/admin/* 管理员接口
└── services/
    ├── __init__.py
    ├── llm_service.py        # 多模型统一调用
    └── prompt_service.py     # 系统提示词注入
```

---

## 三、数据库设计

### 3.1 ER 图

```
users ─────┐
  │        │ 1:N
  │        └──────→ conversations ──────┐
  │                   │                  │ 1:N
  │                   │                  └──────→ messages
  │                   │
  │                   └──────→ prompts (通过 model_id 关联)
  │
  └─────────────────── models (管理员配置，所有用户共享)
```

### 3.2 表结构

```sql
-- 用户账号表
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'user',          -- 'user' | 'admin'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME                -- 软删除
);

-- 模型配置表（管理员配置，前端动态发现）
CREATE TABLE models (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,                -- 前端显示名，如 "GPT-4o"
    provider TEXT NOT NULL,            -- 'openai' | 'anthropic' | 'custom'
    api_url TEXT NOT NULL,             -- API 地址，如 "https://api.openai.com/v1"
    api_key TEXT NOT NULL,             -- 加密存储
    model_id TEXT NOT NULL,            -- 具体模型 ID，如 "gpt-4o"
    enabled INTEGER DEFAULT 1,
    sort_order INTEGER DEFAULT 0,     -- 前端排序
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 系统提示词表（管理员配置，用户无感知）
CREATE TABLE prompts (
    id TEXT PRIMARY KEY,
    model_id TEXT REFERENCES models(id),
    name TEXT NOT NULL,                -- 提示词名称，如 "代码助手"
    system_prompt TEXT NOT NULL,       -- 系统提示词内容
    enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 对话列表表
CREATE TABLE conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    title TEXT,                        -- 对话标题，取第一条用户消息前20字
    model_id TEXT,                     -- 当前对话使用的模型 ID
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME                -- 软删除
);

-- 消息记录表
CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT REFERENCES conversations(id),
    role TEXT NOT NULL,                -- 'user' | 'assistant'
    content TEXT NOT NULL,             -- 消息文本
    attachments TEXT,                  -- JSON: [{"type": "image", "name": "xxx.png", "data_b64": "..."}]
    model_id TEXT,                     -- 实际回复的模型 ID
    tokens_used INTEGER,                -- 本条消息 token 消耗
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 索引
CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_conversations_user ON conversations(user_id);
CREATE INDEX idx_prompts_model ON prompts(model_id);
```

---

## 四、前端详细设计

### 4.1 页面布局

**整体布局（桌面端，固定宽度）**

```
┌──────────────────────────────────────────────────────────┐
│ TopNav: [Logo Chat Marvin] [模型选择▾] [浅/深] [👤用户]   │
├──────────────┬───────────────────────────────────────────┤
│ Sidebar      │  Main Chat Area                           │
│ (260px)      │  (flex: 1)                                │
│              │                                            │
│ ┌──────────┐ │  ┌─────────────────────────────────────┐ │
│ │🔍 搜索... │ │  │                                     │ │
│ └──────────┘ │  │  [User Bubble]      右对齐，深灰底    │ │
│              │  │                                     │ │
│ ┌──────────┐ │  │ [Assistant Bubble] 左对齐，透明底    │ │
│ │➕ 新建对话│ │  │                                     │ │
│ └──────────┘ │  │                                     │ │
│              │  │                                     │ │
│ ┌──────────┐ │  │                                     │ │
│ │📄 对话1  │ │  └─────────────────────────────────────┘ │
│ │📄 对话2 ← │ │  ┌─────────────────────────────────────┐ │
│ │📄 对话3  │ │  │ [📎] [输入消息...          ] [发送]  │ │
│ │📄 对话4  │ │  │ 支持 Ctrl+V 粘贴图片，拖拽上传文件    │ │
│ └──────────┘ │  └─────────────────────────────────────┘ │
└──────────────┴───────────────────────────────────────────┘
```

### 4.2 组件设计

#### Composer（基于 `ComposerPrimitive`）

```tsx
<ComposerPrimitive.Root>
  <ComposerPrimitive.Attachments>
    {/* 附件预览区 */}
  </ComposerPrimitive.Attachments>
  
  <ComposerPrimitive.Input
    placeholder="输入消息，Ctrl+V 粘贴图片..."
    onKeyDown={handleKeyDown}
  />
  
  <ComposerPrimitive.AddAttachment />
  <ComposerPrimitive.Send />
</ComposerPrimitive.Root>
```

**粘贴/拖拽处理逻辑**

```typescript
// useFileUpload.ts
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

function handlePaste(e: ClipboardEvent) {
  const items = Array.from(e.clipboardData.items);
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file.size > MAX_FILE_SIZE) {
        toast.error("图片不能超过 5MB");
        return;
      }
      const base64 = await fileToBase64(file);
      addAttachment({ type: "image", name: file.name, data_b64: base64 });
    }
  }
}

function handleDrop(e: DragEvent) {
  const files = Array.from(e.dataTransfer.files);
  for (const file of files) {
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`文件 ${file.name} 超过 5MB`);
      continue;
    }
    const base64 = await fileToBase64(file);
    addAttachment({ type: "file", name: file.name, data_b64: base64 });
  }
}
```

#### MessageBubble（基于 `MessagePrimitive`）

```tsx
<MessagePrimitive.Root>
  <MessagePrimitive.Role variant="user" />  {/* 或 assistant */}
  <MessagePrimitive.Content />
  <MessagePrimitive.Attachments>
    {/* 图片预览 / 文件图标 */}
  </MessagePrimitive.Attachments>
  <MessagePrimitive.ActionBar>
    <MessagePrimitive.Copy />
    <MessagePrimitive.Reload />
  </MessagePrimitive.ActionBar>
</MessagePrimitive.Root>
```

#### 打字指示器

```tsx
<MessagePartPrimitive.InProgress>
  <span className="typing-dot" />
</MessagePartPrimitive.InProgress>

<style>
.typing-dot {
  display: inline-block;
  animation: bounce 1.4s infinite;
}
@keyframes bounce {
  0%, 60%, 100% { transform: translateY(0); }
  30% { transform: translateY(-4px); }
}
</style>
```

### 4.3 状态管理（Zustand）

```typescript
// stores/chatStore.ts
interface ChatStore {
  // 认证
  user: User | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;

  // 当前对话
  currentConversationId: string | null;
  setCurrentConversation: (id: string) => void;

  // 消息列表
  messages: Message[];
  addMessage: (msg: Message) => void;
  updateStreamingMessage: (id: string, delta: string) => void;
  clearMessages: () => void;

  // 模型
  availableModels: Model[];
  selectedModelId: string;
  setSelectedModel: (id: string) => void;

  // UI 状态
  isStreaming: boolean;
  theme: "dark" | "light";
  toggleTheme: () => void;

  // 对话列表
  conversations: Conversation[];
  fetchConversations: () => Promise<void>;
  createConversation: () => Promise<string>;
  deleteConversation: (id: string) => Promise<void>;
}

// localStorage 持久化
const persistedState = persist(chatStore, {
  partialize: (state) => ({
    token: state.token,
    currentConversationId: state.currentConversationId,
    theme: state.theme,
  }),
});
```

### 4.4 流式对话（useStreamChat）

```typescript
async function sendMessage() {
  const controller = new AbortController();
  
  try {
    setIsStreaming(true);
    const assistantMsgId = nanoid();
    addMessage({ id: assistantMsgId, role: "assistant", content: "" });

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: inputText,
        model_id: selectedModelId,
        conversation_id: currentConversationId,
        attachments,
      }),
      signal: controller.signal,
    });

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      // 解析 SSE: "data: xxx\n\n"
      const lines = chunk.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);
          if (data === "[DONE]") break;
          if (data.startsWith("[ERROR]")) {
            setError(data.slice(7));
            break;
          }
          updateStreamingMessage(assistantMsgId, data);
        }
      }
    }
  } catch (e) {
    if (e.name !== "AbortError") {
      setError("连接失败，请检查网络");
    }
  } finally {
    setIsStreaming(false);
  }
}
```

---

## 五、后端详细设计

### 5.1 依赖

```
fastapi>=0.115.0
uvicorn[standard]>=0.30.0
python-jose[cryptography]    # JWT
passlib[bcrypt]              # 密码哈希
aiosqlite                     # 异步 SQLite
openai>=1.0.0                # OpenAI SDK
anthropic>=0.40.0            # Anthropic SDK
pydantic>=2.0.0
python-multipart              # 文件上传
```

### 5.2 认证流程

**登录接口**

```
POST /api/auth/login
Request:  { "username": "xxx", "password": "xxx" }
Response: { "access_token": "xxx", "token_type": "bearer", "user": {...} }
```

**JWT Token 验证中间件**

```python
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer
from jose import JWTError, jwt

security = HTTPBearer()
SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production")
ALGORITHM = "HS256"

async def get_current_user(token: str = Depends(security)) -> User:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        user = db.query(User).filter_by(id=user_id, deleted_at=None).first()
        if not user:
            raise HTTPException(401, "用户不存在")
        return user
    except JWTError:
        raise HTTPException(401, "Token 无效")

def require_admin(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(403, "需要管理员权限")
    return user
```

### 5.3 流式对话接口

**POST /api/chat**

```python
from fastapi import Depends
from fastapi.responses import StreamingResponse

class ChatRequest(BaseModel):
    message: str
    model_id: str
    conversation_id: str | None = None
    attachments: list[dict] | None = []

@router.post("/chat")
async def chat(request: ChatRequest, user: User = Depends(get_current_user)):
    # 1. 验证模型
    model = db.query(Model).filter_by(id=request.model_id, enabled=True).first()
    if not model:
        raise HTTPException(404, "模型不存在")

    # 2. 获取系统提示词（用户无感知）
    prompt = db.query(Prompt).filter_by(model_id=model.id, enabled=True).first()
    system_msg = prompt.system_prompt if prompt else None

    # 3. 构建消息历史 + 当前消息
    messages = []
    if system_msg:
        messages.append({"role": "system", "content": system_msg})
    # 从数据库加载历史消息...
    messages.append({"role": "user", "content": request.message})

    # 4. 保存用户消息
    user_msg = Message(id=nanoid(), conversation_id=request.conversation_id,
                       role="user", content=request.message,
                       attachments=json.dumps(request.attachments))
    db.add(user_msg)
    db.commit()

    # 5. 流式返回
    return StreamingResponse(
        llm_service.stream_chat(model, messages),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )
```

### 5.4 LLM 服务（多模型统一）

```python
# services/llm_service.py
from openai import AsyncOpenAI
from anthropic import AsyncAnthropic

class LLMService:
    def __init__(self):
        self.clients = {}  # 缓存 client 实例

    def get_client(self, model: Model):
        if model.id not in self.clients:
            if model.provider == "openai":
                self.clients[model.id] = AsyncOpenAI(
                    api_key=model.api_key,
                    base_url=model.api_url or None
                )
            elif model.provider == "anthropic":
                self.clients[model.id] = AsyncAnthropic(
                    api_key=model.api_key,
                    base_url=model.api_url or None
                )
            else:  # custom (OpenAI 兼容格式)
                self.clients[model.id] = AsyncOpenAI(
                    api_key=model.api_key,
                    base_url=model.api_url
                )
        return self.clients[model.id]

    async def stream_chat(self, model: Model, messages: list[dict]):
        client = self.get_client(model)
        
        if model.provider == "anthropic":
            # Anthropic 特殊处理
            async with client.messages.stream(
                model=model.model_id,
                max_tokens=4096,
                messages=messages
            ) as stream:
                async for text in stream.text_stream:
                    yield f"data: {text}\n\n"
        else:
            # OpenAI 兼容格式
            async with client.chat.completions.stream(
                model=model.model_id,
                messages=messages,
                stream=True
            ) as stream:
                async for chunk in stream:
                    if chunk.choices[0].delta.content:
                        yield f"data: {chunk.choices[0].delta.content}\n\n"
        
        yield "data: [DONE]\n\n"
```

### 5.5 管理员接口

| 接口 | 方法 | 说明 | 权限 |
|------|------|------|------|
| `/api/admin/models` | GET | 列出所有模型 | admin |
| `/api/admin/models` | POST | 新增模型 | admin |
| `/api/admin/models/{id}` | PUT | 更新模型 | admin |
| `/api/admin/models/{id}` | DELETE | 删除模型 | admin |
| `/api/admin/prompts` | GET | 列出所有提示词 | admin |
| `/api/admin/prompts` | POST | 创建提示词 | admin |
| `/api/admin/prompts/{id}` | PUT | 更新提示词 | admin |
| `/api/admin/prompts/{id}` | DELETE | 删除提示词 | admin |
| `/api/admin/users` | GET | 用户列表 | admin |

### 5.6 用户端接口

| 接口 | 方法 | 说明 | 权限 |
|------|------|------|------|
| `/api/auth/register` | POST | 用户注册 | 公开 |
| `/api/auth/login` | POST | 用户登录 | 公开 |
| `/api/models` | GET | 获取启用的模型列表 | user |
| `/api/conversations` | GET | 获取对话列表 | user |
| `/api/conversations` | POST | 新建对话 | user |
| `/api/conversations/{id}` | DELETE | 删除对话 | user |
| `/api/conversations/{id}/messages` | GET | 获取消息历史 | user |

---

## 六、错误处理

### 6.1 前端错误处理

| 场景 | 处理方式 |
|------|---------|
| **API 请求失败** | 显示 toast 错误提示，isStreaming = false |
| **Token 过期（401）** | 清除本地 token，跳转登录页 |
| **流式中断** | AbortController 中断，自动重连机制 |
| **文件过大** | 前端拦截，>5MB 提示"文件不能超过 5MB" |
| **网络断连** | 显示重连提示，isStreaming = false |

### 6.2 后端错误处理

```python
# 全局异常捕获
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.error(f"未处理异常: {exc}")
    return JSONResponse(status_code=500, content={"detail": "服务端错误"})

# LLM 调用异常
@router.post("/chat")
async def chat(...):
    try:
        return StreamingResponse(llm_service.stream_chat(...))
    except Exception as e:
        logger.error(f"LLM调用失败: {e}")
        yield "data: [ERROR] 服务端错误，请稍后重试\n\n"
```

### 6.3 附件安全校验

```python
# 后端二次校验 Base64 附件
@app.post("/chat")
async def chat(request: ChatRequest):
    for att in (request.attachments or []):
        size_bytes = len(base64.b64decode(att["data_b64"], validate=True))
        if size_bytes > 5 * 1024 * 1024:
            raise HTTPException(400, f"附件 {att['name']} 超过 5MB")
        
        if att["type"] == "image":
            img = Image.open(BytesIO(base64.b64decode(att["data_b64"])))
            if img.format not in ["PNG", "JPEG", "GIF", "WEBP"]:
                raise HTTPException(400, "不支持的图片格式")
```

---

## 七、实现计划

### Phase 1: 基础架构搭建（预计 2-3 天）

- [ ] 前端项目初始化（`npx assistant-ui create`）
- [ ] 后端项目搭建（FastAPI + SQLite 初始化）
- [ ] 认证系统（登录/注册/JWT）
- [ ] 数据库表创建完成
- [ ] 前后端联调基础请求

### Phase 2: 核心聊天功能（预计 3-4 天）

- [ ] 流式对话接口（/api/chat + SSE）
- [ ] 多模型支持（OpenAI / Anthropic / Custom）
- [ ] 前端消息列表 + 流式打字效果
- [ ] Composer 输入框 + 发送逻辑
- [ ] 对话列表（新建/切换/删除）

### Phase 3: 附件功能（预计 1-2 天）

- [ ] Ctrl+V 粘贴图片（Base64 ≤5MB）
- [ ] 拖拽文件上传
- [ ] 附件预览显示
- [ ] 后端附件校验

### Phase 4: 后台管理（预计 2-3 天）

- [ ] 管理员登录
- [ ] 模型 CRUD（添加/编辑/删除 API 配置）
- [ ] 提示词 CRUD（系统提示词注入）
- [ ] 用户管理（查看/禁用）

### Phase 5: 完善与优化（预计 1-2 天）

- [ ] 深/浅主题切换
- [ ] 对话搜索过滤
- [ ] localStorage 持久化
- [ ] 错误处理完善
- [ ] 细节打磨（打字指示器动画、空状态等）

---

## 八、技术参考

### assistant-ui 官方资源

| 资源 | 链接 |
|------|------|
| GitHub | https://github.com/assistant-ui/assistant-ui |
| 官方文档 | https://www.assistant-ui.com/docs |
| 官方示例 | `examples/with-ai-sdk-v6` |
| Discord 社区 | https://discord.gg/S9dwgCNEFs |

### 快速初始化命令

```bash
# 前端初始化
npx assistant-ui@latest create -t minimal

# 安装依赖
cd frontend && npm install

# 后端初始化
cd backend && pip install -r requirements.txt
```

### 关键依赖版本

**前端**
```json
{
  "@assistant-ui/react": "latest",
  "@assistant-ui/react-ai-sdk": "latest",
  "ai": "^4.0.0",
  "zustand": "^5.0.0",
  "vite": "^6.0.0",
  "typescript": "^5.0.0"
}
```

**后端**
```
fastapi>=0.115.0
uvicorn[standard]>=0.30.0
python-jose[cryptography]
passlib[bcrypt]
aiosqlite
openai>=1.0.0
anthropic>=0.40.0
pydantic>=2.0.0
python-multipart
```
