"""Conversations router - Conversation CRUD + messages endpoints."""

import json
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.routers.auth import get_current_user
from backend.database import get_db_dep
from nanoid import generate as nanoid

router = APIRouter(tags=["conversations"])


class CreateConversationRequest(BaseModel):
    title: str | None = None
    model_id: str | None = None


@router.get("")
async def list_conversations(current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    List all conversations for the current user.
    
    Returns conversations ordered by most recently updated.
    Soft-deleted conversations are excluded.
    """
    cursor = await db.execute(
        "SELECT id, user_id, title, model_id, created_at, updated_at FROM conversations WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC",
        (current_user["id"],)
    )
    rows = await cursor.fetchall()
    return [
        {
            "id": r[0],
            "user_id": r[1],
            "title": r[2],
            "model_id": r[3],
            "created_at": r[4],
            "updated_at": r[5]
        }
        for r in rows
    ]


@router.post("")
async def create_conversation(req: CreateConversationRequest, current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    Create a new conversation.
    
    Args:
        title: Optional conversation title (defaults to "新对话")
        model_id: Optional associated model ID
    """
    conv_id = nanoid()
    title = req.title or "新对话"
    model_id = req.model_id or ""
    await db.execute(
        "INSERT INTO conversations (id, user_id, title, model_id) VALUES (?, ?, ?, ?)",
        (conv_id, current_user["id"], title, model_id)
    )
    await db.commit()
    return {"id": conv_id, "user_id": current_user["id"], "title": title, "model_id": model_id}


@router.delete("/{conversation_id}")
async def delete_conversation(conversation_id: str, current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    Soft-delete a conversation.
    
    Sets deleted_at timestamp instead of removing the record.
    Verifies conversation belongs to current user.
    """
    cursor = await db.execute(
        "SELECT id FROM conversations WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
        (conversation_id, current_user["id"])
    )
    if not await cursor.fetchone():
        raise HTTPException(404, "对话不存在")
    await db.execute(
        "UPDATE conversations SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?",
        (conversation_id,)
    )
    await db.commit()
    return {"success": True}


@router.get("/{conversation_id}/messages")
async def get_messages(conversation_id: str, current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    Get all messages in a conversation.
    
    Verifies conversation belongs to current user before returning messages.
    Returns messages ordered by creation time (oldest first).
    """
    # Verify conversation belongs to user
    cursor = await db.execute(
        "SELECT id FROM conversations WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
        (conversation_id, current_user["id"])
    )
    if not await cursor.fetchone():
        raise HTTPException(404, "对话不存在")
    
    cursor = await db.execute(
        "SELECT id, conversation_id, role, content, attachments, model_id, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conversation_id,)
    )
    rows = await cursor.fetchall()
    return [
        {
            "id": r[0],
            "conversation_id": r[1],
            "role": r[2],
            "content": r[3],
            "attachments": json.loads(r[4]) if r[4] else None,
            "model_id": r[5],
            "created_at": r[6]
        }
        for r in rows
    ]
