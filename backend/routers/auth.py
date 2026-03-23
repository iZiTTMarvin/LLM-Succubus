"""Auth router for Chat Marvin backend - JWT authentication."""

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
import bcrypt
from pydantic import BaseModel
import os

router = APIRouter(tags=["auth"])
security = HTTPBearer()
SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production-use-strong-key")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24


def hash_password(password: str) -> str:
    """Hash a password using bcrypt."""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a password against a hash."""
    return bcrypt.checkpw(password.encode('utf-8'), password_hash.encode('utf-8'))


class RegisterRequest(BaseModel):
    username: str
    password: str


class LoginRequest(BaseModel):
    username: str
    password: str


def create_access_token(data: dict) -> str:
    """Create JWT access token."""
    from datetime import datetime, timedelta
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Dependency to get current authenticated user from JWT token."""
    from backend.database import get_user_by_id
    
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(401, "Token无效")
    except JWTError:
        raise HTTPException(401, "Token无效")
    
    user = await get_user_by_id(user_id)
    if user is None:
        raise HTTPException(401, "用户不存在")
    return user


def require_admin(current_user: dict = Depends(get_current_user)):
    """Dependency to require admin role."""
    if current_user.get("role") != "admin":
        raise HTTPException(403, "需要管理员权限")
    return current_user


@router.post("/register")
async def register(req: RegisterRequest):
    """Register a new user."""
    from backend.database import get_user_by_username, create_user
    
    if len(req.password) < 6:
        raise HTTPException(400, "密码至少需要6个字符")
    
    existing = await get_user_by_username(req.username)
    if existing:
        raise HTTPException(400, "用户名已存在")
    
    password_hash = hash_password(req.password)
    user = await create_user(req.username, password_hash)
    access_token = create_access_token({"sub": user["id"]})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {"id": user["id"], "username": user["username"], "role": user["role"]}
    }


@router.post("/login")
async def login(req: LoginRequest):
    """Login with username and password."""
    from backend.database import get_user_by_username
    
    user = await get_user_by_username(req.username)
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(401, "用户名或密码错误")
    
    access_token = create_access_token({"sub": user["id"]})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {"id": user["id"], "username": user["username"], "role": user["role"]}
    }


@router.post("/logout")
async def logout():
    """Logout endpoint - JWT is stateless, client should discard token."""
    return {"message": "登出成功"}


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Get current authenticated user."""
    return {"id": current_user["id"], "username": current_user["username"], "role": current_user["role"]}
