"""Chat Marvin Backend - Main FastAPI Application."""

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.database import init_db, create_admin_if_not_exists
from backend.routers import auth, chat, models, conversations, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler - runs on startup and shutdown."""
    await init_db()
    
    # Seed admin user from environment variables if provided
    admin_username = os.getenv("FIRST_ADMIN_USERNAME")
    admin_password = os.getenv("FIRST_ADMIN_PASSWORD")
    if admin_username and admin_password:
        await create_admin_if_not_exists(admin_username, admin_password)
    
    yield


app = FastAPI(
    title="Chat Marvin Backend",
    description="Backend API for Chat Marvin LLM Chat Platform",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS middleware - allow all origins for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
app.include_router(models.router, prefix="/api/models", tags=["models"])
app.include_router(conversations.router, prefix="/api/conversations", tags=["conversations"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "chat-marvin-backend"}


@app.get("/")
async def root():
    """Root endpoint."""
    return {"message": "Chat Marvin Backend API", "version": "0.1.0"}
