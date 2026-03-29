"""Chat router - Streaming SSE chat endpoint."""

import asyncio
import base64
import json
import logging
import re
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from PIL import Image
from pydantic import BaseModel

from backend.database import get_db, get_db_dep
from backend.routers.auth import get_current_user
from backend.services.llm_service import LLMService
from backend.services.prompt_service import get_system_prompt
from nanoid import generate as nanoid

router = APIRouter(tags=["chat"])
llm_service = LLMService()
logger = logging.getLogger(__name__)
IMAGE_ONLY_FALLBACK_PROMPT = "识别图片"
FILE_ONLY_FALLBACK_PROMPT = "读取附件"
MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024
SUPPORTED_TEXT_ATTACHMENT_EXTENSIONS = {".json", ".md", ".py"}

VISION_ALLOWED_PATTERNS = (
    r"gpt-4o(?:[-.\w]+)?",
    r"gpt-4\.1(?:[-.\w]+)?",
    r"gpt-4\.5(?:[-.\w]+)?",
    r"gpt-5(?:[-.\w]+)?",
    r"chatgpt-4o(?:[-.\w]+)?",
    r"o1(?:[-.\w]+)?",
    r"o3(?:[-.\w]+)?",
    r"o4(?:[-.\w]+)?",
    r"claude-3(?:[-.\w]+)?",
    r"claude-(?:haiku|sonnet|opus)-4(?:[-.\w]+)?",
    r"gemini(?:[-.][\w]+)?",
    r"grok-vision-beta",
    r"grok-4(?:[-.\w]+)?",
    r"glm-4(?:\.\d+)?v(?:[-.\w]+)?",
    r"qwen(?:2(?:\.5)?|3(?:\.5)?)?-vl(?:[-.\w]+)?",
    r"qwen(?:2\.5|3)?-omni(?:[-.\w]+)?",
    r"qvq(?:[-.\w]+)?",
    r"internvl(?:2)?(?:[-.\w]+)?",
    r"minicpm(?:-v)?(?:[-.\w]+)?",
    r"deepseek-vl(?:[-.\w]+)?",
    r"doubao-(?:vision|seed-(?:1[.-][68]|2[.-]0|code))(?:[-.\w]+)?",
    r"gemma-3(?:[-.\w]+)?",
    r"llama-(?:guard-4|4)(?:[-.\w]+)?",
    r"pixtral(?:[-.\w]+)?",
    r"mimo-v2-omni(?:[-.\w]+)?",
    r"step-1(?:o|v)(?:[-.\w]+)?",
)

VISION_EXCLUDED_PATTERNS = (
    r"gpt-4-\d{4}-preview",
    r"gpt-4-turbo-preview",
    r"gpt-4-32k",
    r"o1-mini",
    r"o3-mini",
    r"o1-preview",
)

VISION_ALLOWED_REGEX = re.compile(rf"(?:{'|'.join(VISION_ALLOWED_PATTERNS)})", re.IGNORECASE)
VISION_EXCLUDED_REGEX = re.compile(rf"(?:{'|'.join(VISION_EXCLUDED_PATTERNS)})", re.IGNORECASE)


def _guess_image_mime(name: str | None) -> str:
    if not name:
        return "image/png"
    lower_name = name.lower()
    if lower_name.endswith(".jpg") or lower_name.endswith(".jpeg"):
        return "image/jpeg"
    if lower_name.endswith(".gif"):
        return "image/gif"
    if lower_name.endswith(".webp"):
        return "image/webp"
    return "image/png"


def _get_lower_file_extension(file_name: str | None) -> str:
    if not file_name:
        return ""
    last_dot = file_name.rfind(".")
    if last_dot < 0:
        return ""
    return file_name[last_dot:].lower()


def _is_supported_text_attachment_name(name: str | None) -> bool:
    return _get_lower_file_extension(name) in SUPPORTED_TEXT_ATTACHMENT_EXTENSIONS


def _decode_attachment_base64(data_b64: str, name: str) -> bytes:
    try:
        return base64.b64decode(data_b64, validate=True)
    except Exception:
        raise HTTPException(400, f"附件 {name} base64 解码失败")


def _parse_attachments_json(attachments_json: str | None) -> list[dict] | None:
    if not attachments_json:
        return None

    try:
        attachments = json.loads(attachments_json)
    except (TypeError, json.JSONDecodeError):
        logger.warning("附件 JSON 解析失败，已回退为空")
        return None

    if not isinstance(attachments, list):
        logger.warning("附件格式异常（非数组），已回退为空")
        return None

    return [item for item in attachments if isinstance(item, dict)]


def _build_user_multimodal_content_from_attachments(text: str, attachments: list[dict] | None) -> str | list[dict]:
    if not attachments:
        return text

    has_image = any(att.get("type") == "image" for att in attachments)
    has_file = any(att.get("type") in {"file", "document"} for att in attachments)

    if text.strip():
        effective_text = text
    elif has_image:
        effective_text = IMAGE_ONLY_FALLBACK_PROMPT
    elif has_file:
        effective_text = FILE_ONLY_FALLBACK_PROMPT
    else:
        effective_text = text

    content_blocks: list[dict] = [{"type": "text", "text": effective_text}]
    effective_blocks = 0

    for att in attachments:
        att_type = att.get("type")

        if att_type == "image":
            data_b64 = att.get("data_b64")
            if not isinstance(data_b64, str) or not data_b64.strip():
                logger.warning("历史消息中存在无效图片附件，已跳过")
                continue

            mime = _guess_image_mime(att.get("name"))
            content_blocks.append(
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{mime};base64,{data_b64}"
                    },
                }
            )
            effective_blocks += 1
            continue

        if att_type in {"file", "document"}:
            name = att.get("name") if isinstance(att.get("name"), str) and att.get("name").strip() else "未知文件"
            data_b64 = att.get("data_b64")
            if not isinstance(data_b64, str) or not data_b64.strip():
                logger.warning("历史消息中存在无效文件附件，已跳过")
                continue

            try:
                raw_bytes = base64.b64decode(data_b64)
                text_content = raw_bytes.decode("utf-8")
            except Exception:
                logger.warning("历史消息中存在无法解码的文件附件（%s），已跳过", name)
                continue

            # 统一用简单的 <attachment> 包裹，便于模型识别来自附件的文本。
            attachment_block = f"<attachment name={name}>\n{text_content}\n</attachment>"
            content_blocks.append({"type": "text", "text": attachment_block})
            effective_blocks += 1
            continue

    if effective_blocks == 0:
        return text

    # 若没有图片，仅文件附件：返回纯文本（便于兼容不支持多模态 content blocks 的 provider）。
    if not has_image and has_file:
        merged = effective_text if effective_text else ""
        for block in content_blocks[1:]:
            if block.get("type") == "text" and isinstance(block.get("text"), str):
                merged = (merged + "\n\n" + block["text"]).strip()
        return merged

    return content_blocks


def _build_user_multimodal_content(text: str, attachments_json: str | None) -> str | list[dict]:
    return _build_user_multimodal_content_from_attachments(text, _parse_attachments_json(attachments_json))


def _build_conversation_title(message: str, attachments: list[dict] | None) -> str:
    trimmed_message = message.strip()
    if trimmed_message:
        return trimmed_message[:20] + "..." if len(trimmed_message) > 20 else trimmed_message

    has_image_attachment = any(att.get("type") == "image" for att in attachments or [])
    if has_image_attachment:
        return "图片消息"

    has_file_attachment = any(att.get("type") in {"file", "document"} for att in attachments or [])
    if has_file_attachment:
        return "文件消息"

    return "新对话"


def _model_supports_image_input(model: dict) -> bool:
    provider = str(model.get("provider") or "").lower()
    model_identifier = str(model.get("model_id") or "").lower()
    model_name = str(model.get("name") or "").lower().replace(" ", "-")
    supports_vision_override = model.get("supports_vision")

    if provider == "anthropic":
        return False

    if supports_vision_override is not None:
        return bool(supports_vision_override)

    if provider in {"openai", "custom"}:
        candidates = [model_identifier, model_name]
        for candidate in candidates:
            if VISION_EXCLUDED_REGEX.search(candidate):
                continue
            if VISION_ALLOWED_REGEX.search(candidate):
                return True

    return False


def _validate_attachments(model: dict, attachments: list[dict] | None) -> None:
    if not attachments:
        return

    has_image = any(att.get("type") == "image" for att in attachments)
    if has_image and not _model_supports_image_input(model):
        raise HTTPException(400, f"模型 {model['name']} 暂不支持图片输入，请切换视觉模型")

    for att in attachments:
        try:
            att_type = att.get("type")
            name = att.get("name") if isinstance(att.get("name"), str) and att.get("name").strip() else "未知文件"
            data_b64 = att.get("data_b64")
            if not isinstance(data_b64, str) or not data_b64.strip():
                if att_type == "image":
                    raise HTTPException(400, f"附件 {name} 缺少有效图片数据")
                raise HTTPException(400, f"附件 {name} 缺少有效文件数据")

            data = _decode_attachment_base64(data_b64, name)
            if len(data) > MAX_ATTACHMENT_BYTES:
                raise HTTPException(400, f"附件 {name} 超过 5MB")

            if att_type == "image":
                try:
                    img = Image.open(BytesIO(data))
                    if img.format not in ["PNG", "JPEG", "GIF", "WEBP"]:
                        raise HTTPException(400, f"不支持的图片格式: {img.format}")
                except HTTPException:
                    raise
                except Exception:
                    raise HTTPException(400, f"无法解析图片: {name}")
                continue

            if att_type in {"file", "document"}:
                if not _is_supported_text_attachment_name(name):
                    raise HTTPException(400, f"不支持的文件类型: {name}")
                try:
                    data.decode("utf-8")
                except UnicodeDecodeError:
                    raise HTTPException(400, f"附件 {name} 不是有效的 UTF-8 文本")
                continue

            raise HTTPException(400, f"不支持的附件类型: {att_type}")
        except HTTPException:
            raise
        except Exception as exc:
            logger.exception("附件处理失败")
            raise HTTPException(400, f"附件处理失败: {str(exc)}")


class ChatRequest(BaseModel):
    message: str
    model_id: str
    conversation_id: str | None = None
    attachments: list[dict] | None = None
    regenerate_message_id: str | None = None


@router.post("")
async def chat(request: ChatRequest, current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    Streaming chat endpoint - sends SSE events for real-time response streaming.

    Creates a new conversation if needed, saves messages to database,
    and streams LLM responses as Server-Sent Events.
    """
    cursor = await db.execute(
        "SELECT * FROM models WHERE id = ? AND enabled = 1", (request.model_id,)
    )
    model = await cursor.fetchone()
    if not model:
        raise HTTPException(404, "模型不存在")
    model = dict(model)

    system_prompt = await get_system_prompt(db, request.model_id)

    if request.regenerate_message_id and not request.conversation_id:
        raise HTTPException(400, "重新生成必须基于已有对话")

    if not request.conversation_id:
        conv_id = nanoid()
        title = _build_conversation_title(request.message, request.attachments)
        await db.execute(
            "INSERT INTO conversations (id, user_id, title, model_id) VALUES (?, ?, ?, ?)",
            (conv_id, current_user["id"], title, request.model_id)
        )
        await db.commit()
        request.conversation_id = conv_id
    else:
        cursor = await db.execute(
            "SELECT * FROM conversations WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
            (request.conversation_id, current_user["id"])
        )
        conv = await cursor.fetchone()
        if not conv:
            raise HTTPException(404, "对话不存在")

    effective_message = request.message
    effective_attachments = request.attachments
    title_source_message = request.message
    regenerate_rowid: int | None = None

    if request.regenerate_message_id:
        cursor = await db.execute(
            """
            SELECT m.rowid AS message_rowid, m.role, m.content, m.attachments
            FROM messages m
            JOIN conversations c ON c.id = m.conversation_id
            WHERE m.id = ? AND m.conversation_id = ? AND c.user_id = ? AND c.deleted_at IS NULL
            """,
            (request.regenerate_message_id, request.conversation_id, current_user["id"])
        )
        regenerate_target = await cursor.fetchone()
        if not regenerate_target:
            raise HTTPException(404, "找不到可重新生成的用户消息")
        if regenerate_target["role"] != "user":
            raise HTTPException(400, "只能重新生成用户消息对应的回复")

        effective_message = regenerate_target["content"]
        title_source_message = effective_message
        effective_attachments = _parse_attachments_json(regenerate_target["attachments"])
        regenerate_rowid = regenerate_target["message_rowid"]

    _validate_attachments(model, effective_attachments)

    if regenerate_rowid is not None:
        await db.execute(
            "DELETE FROM messages WHERE conversation_id = ? AND rowid > ?",
            (request.conversation_id, regenerate_rowid)
        )
    else:
        user_msg_id = nanoid()
        attachments_json = json.dumps(effective_attachments) if effective_attachments else None
        await db.execute(
            "INSERT INTO messages (id, conversation_id, role, content, attachments, model_id) VALUES (?, ?, ?, ?, ?, ?)",
            (user_msg_id, request.conversation_id, "user", effective_message, attachments_json, request.model_id)
        )
        await db.execute(
            "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (request.conversation_id,)
        )
        await db.commit()

    cursor = await db.execute(
        "SELECT role, content, attachments FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC",
        (request.conversation_id,)
    )
    history = await cursor.fetchall()

    llm_messages = []
    if system_prompt:
        llm_messages.append({"role": "system", "content": system_prompt})
    for row in history:
        role = row[0]
        content = row[1]
        history_attachments_json = row[2]
        if role == "user":
            llm_messages.append({
                "role": role,
                "content": _build_user_multimodal_content(content, history_attachments_json)
            })
        else:
            llm_messages.append({"role": role, "content": content})

    async def generate():
        accumulated_thinking = ""
        accumulated_content = ""
        try:
            async for chunk in llm_service.stream_chat(
                model["provider"], model["api_key"], model["api_url"],
                model["model_id"], llm_messages
            ):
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
                            accumulated_content += raw
                yield chunk
        except asyncio.CancelledError:
            # 客户端断开（刷新/切换会话等）会触发取消。
            logger.info("chat stream cancelled by client, will persist partial assistant content")
        except Exception:
            logger.exception("chat stream failed")
            model_name = str(model.get("name") or "当前模型")
            yield f"data: [ERROR] 模型 {model_name} 当前不可用，请稍后重试或切换其他模型\n\n"

        full_response = ""
        if accumulated_content.strip() or accumulated_thinking.strip():
            full_response = (
                f"<think>{accumulated_thinking}</think>{accumulated_content}"
                if accumulated_thinking
                else accumulated_content
            )

        if full_response:
            # 关键修复：generate() 是 lazy async generator，执行时 FastAPI 依赖注入
            # 提供的 db 连接可能已被清理（依赖的生命周期在路由函数 return 后即结束）。
            # 因此落库操作必须使用独立的 DB 连接，而非依赖注入的 db。
            try:
                async with get_db() as persist_db:
                    assistant_msg_id = nanoid()
                    await persist_db.execute(
                        "INSERT INTO messages (id, conversation_id, role, content, model_id) VALUES (?, ?, ?, ?, ?)",
                        (assistant_msg_id, request.conversation_id, "assistant", full_response, request.model_id)
                    )

                    cursor2 = await persist_db.execute(
                        "SELECT title FROM conversations WHERE id = ?",
                        (request.conversation_id,)
                    )
                    title_row = await cursor2.fetchone()
                    if title_row and title_row[0] == "新对话":
                        new_title = _build_conversation_title(title_source_message, effective_attachments)
                        await persist_db.execute(
                            "UPDATE conversations SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                            (new_title, request.conversation_id)
                        )
                    else:
                        await persist_db.execute(
                            "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                            (request.conversation_id,)
                        )

                    await persist_db.commit()
            except Exception:
                logger.exception("保存 assistant 消息失败")

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )
