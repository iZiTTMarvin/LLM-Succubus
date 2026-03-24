"""Chat router - Streaming SSE chat endpoint."""

import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from backend.routers.auth import get_current_user
from backend.services.llm_service import LLMService
from backend.database import get_db_dep
from backend.services.prompt_service import get_system_prompt
from nanoid import generate as nanoid

router = APIRouter(tags=["chat"])
llm_service = LLMService()


class ChatRequest(BaseModel):
    message: str
    model_id: str
    conversation_id: str | None = None
    attachments: list[dict] | None = []


@router.post("")
async def chat(request: ChatRequest, current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    Streaming chat endpoint - sends SSE events for real-time response streaming.
    
    Creates a new conversation if needed, saves messages to database,
    and streams LLM responses as Server-Sent Events.
    """
    # 1. Validate model exists and is enabled
    cursor = await db.execute(
        "SELECT * FROM models WHERE id = ? AND enabled = 1", (request.model_id,)
    )
    model = await cursor.fetchone()
    if not model:
        raise HTTPException(404, "模型不存在")
    model = dict(model)
    
    # 2. 获取系统提示词（通过 prompt_service 统一查询）
    system_prompt = await get_system_prompt(db, request.model_id)
    
    # Validate attachments
    if request.attachments:
        import base64
        from PIL import Image
        from io import BytesIO
        
        for att in request.attachments:
            try:
                # Decode and validate size
                data = base64.b64decode(att["data_b64"])
                if len(data) > 5 * 1024 * 1024:  # 5MB
                    raise HTTPException(400, f"附件 {att.get('name', '未知文件')} 超过 5MB")
                
                # Validate image format if it's an image
                if att.get("type") == "image":
                    try:
                        img = Image.open(BytesIO(data))
                        if img.format not in ["PNG", "JPEG", "GIF", "WEBP"]:
                            raise HTTPException(400, f"不支持的图片格式: {img.format}")
                    except Exception:
                        raise HTTPException(400, f"无法解析图片: {att.get('name', '未知文件')}")
            except HTTPException:
                raise
            except Exception as e:
                raise HTTPException(400, f"附件处理失败: {str(e)}")
    
    # 3. Create conversation if needed, or verify existing one belongs to user
    if not request.conversation_id:
        conv_id = nanoid()
        title = request.message[:20] + "..." if len(request.message) > 20 else request.message
        await db.execute(
            "INSERT INTO conversations (id, user_id, title, model_id) VALUES (?, ?, ?, ?)",
            (conv_id, current_user["id"], title, request.model_id)
        )
        await db.commit()
        request.conversation_id = conv_id
    else:
        # Verify conversation belongs to current user
        cursor = await db.execute(
            "SELECT * FROM conversations WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
            (request.conversation_id, current_user["id"])
        )
        conv = await cursor.fetchone()
        if not conv:
            raise HTTPException(404, "对话不存在")
    
    # 4. Save user message to database
    user_msg_id = nanoid()
    attachments_json = json.dumps(request.attachments) if request.attachments else None
    await db.execute(
        "INSERT INTO messages (id, conversation_id, role, content, attachments, model_id) VALUES (?, ?, ?, ?, ?, ?)",
        (user_msg_id, request.conversation_id, "user", request.message, attachments_json, request.model_id)
    )
    
    # Update conversation timestamp
    await db.execute(
        "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (request.conversation_id,)
    )
    await db.commit()
    
    # 5. Build messages list for LLM (with history and optional system prompt)
    cursor = await db.execute(
        "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (request.conversation_id,)
    )
    history = await cursor.fetchall()
    
    llm_messages = []
    if system_prompt:
        llm_messages.append({"role": "system", "content": system_prompt})
    for row in history:
        llm_messages.append({"role": row[0], "content": row[1]})
    
    # 6. Stream response as SSE，流结束后保存 assistant 消息并更新标题
    async def generate():
        accumulated_thinking = ""
        accumulated_content = ""
        try:
            async for chunk in llm_service.stream_chat(
                model["provider"], model["api_key"], model["api_url"],
                model["model_id"], llm_messages
            ):
                # chunk 格式为 "data: {...}\n\n" (JSON) 或 "data: [DONE]\n\n"
                if chunk.startswith("data: "):
                    raw = chunk[6:].rstrip("\n")
                    if raw and raw != "[DONE]":
                        try:
                            event = json.loads(raw)
                            if event.get("type") == "thinking":
                                accumulated_thinking += event.get("text", "")
                            else:
                                accumulated_content += event.get("text", "")
                        except (json.JSONDecodeError, AttributeError):
                            # fallback: 纯文本当作 content
                            accumulated_content += raw
                yield chunk
        except Exception as e:
            yield f"data: [ERROR] {str(e)}\n\n"

        # 流结束后保存 assistant 完整回复到数据库
        # 思考内容用 <think> 标签包裹，方便历史消息解析
        if accumulated_thinking:
            full_response = f"<think>{accumulated_thinking}</think>{accumulated_content}"
        else:
            full_response = accumulated_content

        if full_response:
            assistant_msg_id = nanoid()
            await db.execute(
                "INSERT INTO messages (id, conversation_id, role, content, model_id) VALUES (?, ?, ?, ?, ?)",
                (assistant_msg_id, request.conversation_id, "assistant", full_response, request.model_id)
            )
            
            # 如果对话标题为"新对话"，用 user 消息前 20 字自动更新
            cursor2 = await db.execute(
                "SELECT title FROM conversations WHERE id = ?",
                (request.conversation_id,)
            )
            title_row = await cursor2.fetchone()
            if title_row and title_row[0] == "新对话":
                new_title = request.message[:20] + ("..." if len(request.message) > 20 else "")
                await db.execute(
                    "UPDATE conversations SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    (new_title, request.conversation_id)
                )
            
            await db.execute(
                "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (request.conversation_id,)
            )
            await db.commit()
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )
