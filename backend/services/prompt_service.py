"""Prompt Service - 系统提示词查询与注入服务。

从 chat.py 中提取的提示词逻辑，提供统一的系统提示词查询接口。
"""

import aiosqlite


async def get_system_prompt(db: aiosqlite.Connection, model_id: str) -> str | None:
    """查询指定模型的系统提示词。
    
    按创建时间倒序取第一条启用的提示词。如果没有配置提示词则返回 None。
    
    Args:
        db: 数据库连接
        model_id: 模型 ID
        
    Returns:
        系统提示词内容，如果未配置则返回 None
    """
    cursor = await db.execute(
        "SELECT system_prompt FROM prompts WHERE model_id = ? AND enabled = 1 ORDER BY created_at DESC LIMIT 1",
        (model_id,)
    )
    row = await cursor.fetchone()
    return row[0] if row else None
