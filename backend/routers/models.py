"""Models router - User-facing models endpoint (hides API keys)."""

from fastapi import APIRouter, Depends
from backend.routers.auth import get_current_user
from backend.database import get_db_dep

router = APIRouter(tags=["models"])


@router.get("")
async def list_models(current_user: dict = Depends(get_current_user), db=Depends(get_db_dep)):
    """
    List all enabled models for the current user.
    
    Returns model configurations WITHOUT API keys for security.
    """
    cursor = await db.execute(
        "SELECT id, name, provider, api_url, model_id, supports_vision, enabled FROM models WHERE enabled = 1 ORDER BY sort_order ASC"
    )
    rows = await cursor.fetchall()
    return [
        {
            "id": r[0],
            "name": r[1],
            "provider": r[2],
            "api_url": r[3],
            "model_id": r[4],
            "supports_vision": None if r[5] is None else bool(r[5]),
            "enabled": bool(r[6])
        }
        for r in rows
    ]
