"""Database module for Chat Marvin backend."""

import aiosqlite
from contextlib import asynccontextmanager
from pathlib import Path
from nanoid import generate as nanoid

DATABASE_PATH = Path(__file__).parent / "chat_marvin.db"


@asynccontextmanager
async def get_db():
    """Async context manager for database connections."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        yield db


async def init_db():
    """Initialize database with all tables and indexes."""
    async with get_db() as db:
        # Create users table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'user',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                deleted_at DATETIME
            )
        """)

        # Create models table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS models (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                provider TEXT NOT NULL,
                api_url TEXT NOT NULL,
                api_key TEXT NOT NULL,
                model_id TEXT NOT NULL,
                supports_vision INTEGER,
                enabled INTEGER DEFAULT 1,
                sort_order INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor = await db.execute("PRAGMA table_info(models)")
        columns = await cursor.fetchall()
        column_names = {column[1] for column in columns}
        if "supports_vision" not in column_names:
            await db.execute("ALTER TABLE models ADD COLUMN supports_vision INTEGER")

        # Create prompts table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS prompts (
                id TEXT PRIMARY KEY,
                model_id TEXT,
                name TEXT NOT NULL,
                system_prompt TEXT NOT NULL,
                enabled INTEGER DEFAULT 1,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Create conversations table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                title TEXT,
                model_id TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                deleted_at DATETIME
            )
        """)

        # Create messages table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                attachments TEXT,
                model_id TEXT,
                tokens_used INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Create indexes
        await db.execute("""
            CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id)
        """)
        await db.execute("""
            CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id)
        """)
        await db.execute("""
            CREATE INDEX IF NOT EXISTS idx_prompts_model ON prompts(model_id)
        """)

        await db.commit()


async def get_user_by_username(username: str) -> dict | None:
    """Get user by username."""
    async with get_db() as db:
        row = await db.execute(
            "SELECT * FROM users WHERE username = ? AND deleted_at IS NULL",
            (username,)
        )
        result = await row.fetchone()
        return dict(result) if result else None


async def get_user_by_id(user_id: str) -> dict | None:
    """Get user by ID."""
    async with get_db() as db:
        row = await db.execute(
            "SELECT * FROM users WHERE id = ? AND deleted_at IS NULL",
            (user_id,)
        )
        result = await row.fetchone()
        return dict(result) if result else None


async def create_user(username: str, password_hash: str, role: str = "user") -> dict:
    """Create a new user."""
    user_id = nanoid()
    async with get_db() as db:
        await db.execute(
            "INSERT INTO users (id, username, password_hash, role) VALUES (?, ?, ?, ?)",
            (user_id, username, password_hash, role)
        )
        await db.commit()
    return {"id": user_id, "username": username, "role": role}


async def get_db_dep():
    """FastAPI Depends 兼容的数据库连接依赖（async generator）。
    
    与 get_db() context manager 功能相同，但以 async generator 形式提供，
    适配 FastAPI 的 Depends() 注入机制。所有 router 应统一使用此依赖。
    
    Yields:
        aiosqlite.Connection: 带 Row factory 的数据库连接
    """
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        yield db


async def create_admin_if_not_exists(username: str, password: str):
    """Create admin user if not exists (for initial setup)."""
    existing = await get_user_by_username(username)
    if existing:
        return
    import bcrypt
    password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    await create_user(username, password_hash, role="admin")
