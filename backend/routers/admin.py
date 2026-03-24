from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.routers.auth import get_current_user, require_admin
from backend.database import get_db
from nanoid import generate as nanoid

router = APIRouter(tags=["admin"])

# ============ Model CRUD ============

class ModelCreate(BaseModel):
    name: str
    provider: str  # 'openai' | 'anthropic' | 'custom'
    api_url: str
    api_key: str
    model_id: str
    supports_vision: bool | None = None
    enabled: bool = True
    sort_order: int = 0

class ModelUpdate(BaseModel):
    name: str | None = None
    provider: str | None = None
    api_url: str | None = None
    api_key: str | None = None
    model_id: str | None = None
    supports_vision: bool | None = None
    enabled: bool | None = None
    sort_order: int | None = None

@router.get("/models")
async def list_models_admin(current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id, name, provider, api_url, api_key, model_id, supports_vision, enabled, sort_order, created_at, updated_at FROM models ORDER BY sort_order ASC"
        )
        rows = await cursor.fetchall()
        return [
            {
                "id": r[0], "name": r[1], "provider": r[2], "api_url": r[3],
                "api_key": r[4], "model_id": r[5], "supports_vision": None if r[6] is None else bool(r[6]),
                "enabled": bool(r[7]), "sort_order": r[8], "created_at": r[9], "updated_at": r[10]
            }
            for r in rows
        ]

@router.post("/models")
async def create_model(req: ModelCreate, current_user: dict = Depends(require_admin)):
    model_id = nanoid()
    async with get_db() as db:
        await db.execute(
            """INSERT INTO models (id, name, provider, api_url, api_key, model_id, supports_vision, enabled, sort_order)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                model_id,
                req.name,
                req.provider,
                req.api_url,
                req.api_key,
                req.model_id,
                None if req.supports_vision is None else (1 if req.supports_vision else 0),
                1 if req.enabled else 0,
                req.sort_order,
            )
        )
        await db.commit()
    return {
        "id": model_id,
        "name": req.name,
        "provider": req.provider,
        "api_url": req.api_url,
        "api_key": req.api_key,
        "model_id": req.model_id,
        "supports_vision": req.supports_vision,
        "enabled": req.enabled,
        "sort_order": req.sort_order,
    }

@router.put("/models/{model_id}")
async def update_model(model_id: str, req: ModelUpdate, current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        # Check exists
        cursor = await db.execute("SELECT id FROM models WHERE id = ?", (model_id,))
        if not await cursor.fetchone():
            raise HTTPException(404, "模型不存在")
        
        # Build update query dynamically
        updates = []
        values = []
        if req.name is not None:
            updates.append("name = ?")
            values.append(req.name)
        if req.provider is not None:
            updates.append("provider = ?")
            values.append(req.provider)
        if req.api_url is not None:
            updates.append("api_url = ?")
            values.append(req.api_url)
        if req.api_key is not None:
            updates.append("api_key = ?")
            values.append(req.api_key)
        if req.model_id is not None:
            updates.append("model_id = ?")
            values.append(req.model_id)
        if req.supports_vision is not None:
            updates.append("supports_vision = ?")
            values.append(1 if req.supports_vision else 0)
        if req.enabled is not None:
            updates.append("enabled = ?")
            values.append(1 if req.enabled else 0)
        if req.sort_order is not None:
            updates.append("sort_order = ?")
            values.append(req.sort_order)
        
        if updates:
            updates.append("updated_at = CURRENT_TIMESTAMP")
            values.append(model_id)
            query = f"UPDATE models SET {', '.join(updates)} WHERE id = ?"
            await db.execute(query, tuple(values))
            await db.commit()
    
    return {"success": True}

@router.delete("/models/{model_id}")
async def delete_model(model_id: str, current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM models WHERE id = ?", (model_id,))
        if not await cursor.fetchone():
            raise HTTPException(404, "模型不存在")
        await db.execute("UPDATE models SET enabled = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (model_id,))
        await db.commit()
    return {"success": True}

# ============ Prompt CRUD ============

class PromptCreate(BaseModel):
    model_id: str
    name: str
    system_prompt: str
    enabled: bool = True

class PromptUpdate(BaseModel):
    name: str | None = None
    system_prompt: str | None = None
    enabled: bool | None = None

@router.get("/prompts")
async def list_prompts(current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id, model_id, name, system_prompt, enabled, created_at, updated_at FROM prompts ORDER BY created_at DESC"
        )
        rows = await cursor.fetchall()
        return [
            {
                "id": r[0], "model_id": r[1], "name": r[2], "system_prompt": r[3],
                "enabled": bool(r[4]), "created_at": r[5], "updated_at": r[6]
            }
            for r in rows
        ]

@router.post("/prompts")
async def create_prompt(req: PromptCreate, current_user: dict = Depends(require_admin)):
    prompt_id = nanoid()
    async with get_db() as db:
        # Verify model exists
        cursor = await db.execute("SELECT id FROM models WHERE id = ?", (req.model_id,))
        if not await cursor.fetchone():
            raise HTTPException(404, "模型不存在")
        
        await db.execute(
            """INSERT INTO prompts (id, model_id, name, system_prompt, enabled)
               VALUES (?, ?, ?, ?, ?)""",
            (prompt_id, req.model_id, req.name, req.system_prompt, 1 if req.enabled else 0)
        )
        await db.commit()
    return {"id": prompt_id, "model_id": req.model_id, "name": req.name, "system_prompt": req.system_prompt, "enabled": req.enabled}

@router.put("/prompts/{prompt_id}")
async def update_prompt(prompt_id: str, req: PromptUpdate, current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM prompts WHERE id = ?", (prompt_id,))
        if not await cursor.fetchone():
            raise HTTPException(404, "提示词不存在")
        
        updates = []
        values = []
        if req.name is not None:
            updates.append("name = ?")
            values.append(req.name)
        if req.system_prompt is not None:
            updates.append("system_prompt = ?")
            values.append(req.system_prompt)
        if req.enabled is not None:
            updates.append("enabled = ?")
            values.append(1 if req.enabled else 0)
        
        if updates:
            updates.append("updated_at = CURRENT_TIMESTAMP")
            values.append(prompt_id)
            query = f"UPDATE prompts SET {', '.join(updates)} WHERE id = ?"
            await db.execute(query, tuple(values))
            await db.commit()
    
    return {"success": True}

@router.delete("/prompts/{prompt_id}")
async def delete_prompt(prompt_id: str, current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        cursor = await db.execute("SELECT id FROM prompts WHERE id = ?", (prompt_id,))
        if not await cursor.fetchone():
            raise HTTPException(404, "提示词不存在")
        await db.execute("UPDATE prompts SET enabled = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (prompt_id,))
        await db.commit()
    return {"success": True}

# ============ User Management ============

@router.get("/users")
async def list_users(current_user: dict = Depends(require_admin)):
    async with get_db() as db:
        cursor = await db.execute(
            "SELECT id, username, role, created_at, deleted_at FROM users ORDER BY created_at DESC"
        )
        rows = await cursor.fetchall()
        return [
            {
                "id": r[0], "username": r[1], "role": r[2],
                "created_at": r[3], "deleted_at": r[4]
            }
            for r in rows
        ]
